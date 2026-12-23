// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint32, euint64, euint128, externalEbool, externalEuint64, externalEuint128} from "@fhevm/solidity/lib/FHE.sol";
import {IConfidentialToken} from "./interfaces/IConfidentialToken.sol";

/// @title HesokuriCore
/// @notice A wallet with two encrypted balances. A PIN or a password opens the everyday balance,
///         five secret words open the savings. Savings can only move into the everyday balance
///         after a fixed waiting time, and every action uses the same `act` function so that
///         sending, asking to move savings, cancelling and refreshing look alike on chain.
/// @dev    There is no owner, no pause, no upgrade and no admin withdrawal. The waiting time comes
///         from `_delay()`, a pure function that each deployable contract fixes at compile time.
///
///         Reading savings: there is no fixed savings viewer. Zama's gateway records every user
///         decryption request publicly together with the requesting address, so a fixed viewer
///         would show when savings are opened. Instead every `act` takes a fresh, one-time
///         `peekViewer` and grants it a "peek": the savings balance if the tag matches, an
///         encrypted zero otherwise. The app decrypts the peek after every action, used or not.
abstract contract HesokuriCore {
    /// @notice Maximum number of matured move requests settled inside one `act`.
    uint256 public constant SETTLE_PER_ACT = 2;

    struct Slot {
        euint64 amount; // encrypted amount to move from savings to daily (0 for most actions)
        euint32 epoch; // encrypted epoch at request time
        uint64 readyAt; // public: block time after which the slot may settle
    }

    struct Account {
        address phoneKey; // may call act
        address recoveryKey; // may call recover
        address dailyViewer; // may decrypt the daily balance
        bytes32 salt; // public per-account salt for key derivation on the device
        euint64 daily;
        euint64 savings;
        euint128 savingsTag; // secret comparison value derived from the five words
        euint32 epoch; // increases on a valid cancel and on recover
        uint64 head; // index of the oldest unsettled slot
        uint64 tail; // index of the next slot to write
    }

    IConfidentialToken public immutable token;

    uint256 public accountCount;
    mapping(uint256 => Account) private _accounts;
    mapping(uint256 => mapping(uint256 => Slot)) private _slots;
    mapping(address => uint256) public accountOfPhoneKey; // 0 = none (ids start at 1)
    mapping(uint256 => euint64) private _lastPeek;

    event AccountCreated(uint256 indexed accountId, address indexed phoneKey, address indexed recoveryKey);
    event Deposited(uint256 indexed accountId, address indexed from);
    event Acted(uint256 indexed accountId, address indexed to, uint64 slotIndex, address peekViewer);
    event Recovered(uint256 indexed accountId, address indexed newPhoneKey);

    error NotPhoneKey();
    error NotRecoveryKey();
    error UnknownAccount();
    error KeyInUse();
    error ZeroAddress();

    constructor(IConfidentialToken token_) {
        token = token_;
    }

    /// @dev Waiting time for a savings move. Fixed per deployed contract.
    function _delay() internal pure virtual returns (uint64);

    /// @notice Waiting time in seconds for a savings move in this contract.
    function delay() external pure returns (uint64) {
        return _delay();
    }

    // ---------------------------------------------------------------------
    // Account set-up
    // ---------------------------------------------------------------------

    /// @notice Creates an account. Called by the phone key. Every account gets a savings slot,
    ///         whether it is used or not: a user who skips the five words still sends a random tag.
    function createAccount(
        address recoveryKey,
        address dailyViewer,
        bytes32 salt,
        externalEuint128 encTag,
        bytes calldata inputProof
    ) external returns (uint256 accountId) {
        if (recoveryKey == address(0) || dailyViewer == address(0)) revert ZeroAddress();
        if (accountOfPhoneKey[msg.sender] != 0) revert KeyInUse();

        accountId = ++accountCount;
        Account storage a = _accounts[accountId];
        a.phoneKey = msg.sender;
        a.recoveryKey = recoveryKey;
        a.dailyViewer = dailyViewer;
        a.salt = salt;
        accountOfPhoneKey[msg.sender] = accountId;

        a.savingsTag = FHE.fromExternal(encTag, inputProof);
        FHE.allowThis(a.savingsTag);

        a.daily = FHE.asEuint64(0);
        a.savings = FHE.asEuint64(0);
        a.epoch = FHE.asEuint32(0);
        _allowBalances(a);
        FHE.allowThis(a.epoch);

        emit AccountCreated(accountId, msg.sender, recoveryKey);
    }

    // ---------------------------------------------------------------------
    // Deposit
    // ---------------------------------------------------------------------

    /// @notice Pulls confidential tokens from the caller into an account. Whether the money goes to
    ///         daily or savings is encrypted. The caller must have made this contract an operator
    ///         on the token first. The credited amount is what the token actually transferred.
    function deposit(
        uint256 accountId,
        externalEuint64 encAmount,
        externalEbool encToSavings,
        bytes calldata inputProof
    ) external {
        Account storage a = _account(accountId);
        euint64 amount = FHE.fromExternal(encAmount, inputProof);
        ebool toSavings = FHE.fromExternal(encToSavings, inputProof);

        FHE.allowTransient(amount, address(token));
        euint64 received = token.confidentialTransferFrom(msg.sender, address(this), amount);

        euint64 toS = FHE.select(toSavings, received, FHE.asEuint64(0));
        euint64 toD = FHE.sub(received, toS);

        // Overflow guard: credit nothing to a balance that would wrap, and send it back.
        euint64 newS = FHE.add(a.savings, toS);
        ebool okS = FHE.ge(newS, a.savings);
        euint64 newD = FHE.add(a.daily, toD);
        ebool okD = FHE.ge(newD, a.daily);
        a.savings = FHE.select(okS, newS, a.savings);
        a.daily = FHE.select(okD, newD, a.daily);
        euint64 refund = FHE.add(FHE.select(okS, FHE.asEuint64(0), toS), FHE.select(okD, FHE.asEuint64(0), toD));
        FHE.allowTransient(refund, address(token));
        token.confidentialTransfer(msg.sender, refund);

        _allowBalances(a);
        emit Deposited(accountId, msg.sender);
    }

    // ---------------------------------------------------------------------
    // The one action
    // ---------------------------------------------------------------------

    /// @notice Every action goes through here: send, ask to move savings, cancel, and refresh.
    /// @param to       Public recipient. Refresh, move and cancel send an encrypted zero to the caller.
    /// @param peekViewer A fresh one-time address. It may decrypt this action's peek handle.
    /// @param encAmount Encrypted amount to send from daily (0 if not sending).
    /// @param encMove   Encrypted amount to move from savings to daily after the delay (0 if not moving).
    /// @param encTag    Encrypted tag. Derived from the five words for move and cancel, random otherwise.
    /// @param encCancel Encrypted flag. True cancels every pending move when the tag matches.
    function act(
        uint256 accountId,
        address to,
        address peekViewer,
        externalEuint64 encAmount,
        externalEuint64 encMove,
        externalEuint128 encTag,
        externalEbool encCancel,
        bytes calldata inputProof
    ) external {
        Account storage a = _account(accountId);
        if (msg.sender != a.phoneKey) revert NotPhoneKey();

        euint64 amount = FHE.fromExternal(encAmount, inputProof);
        euint64 move = FHE.fromExternal(encMove, inputProof);
        euint128 tag = FHE.fromExternal(encTag, inputProof);
        ebool cancel = FHE.fromExternal(encCancel, inputProof);

        // 1. Settle up to SETTLE_PER_ACT matured slots. `readyAt` is public, so this `if` only reads
        //    public data. Every act writes a slot, so slot timing is the same for every user.
        _settle(accountId, a);

        // 2. Send from daily if it is enough, otherwise send zero. Never revert on balance.
        ebool enough = FHE.le(amount, a.daily);
        euint64 sent = FHE.select(enough, amount, FHE.asEuint64(0));
        a.daily = FHE.sub(a.daily, sent);
        FHE.allowTransient(sent, address(token));
        euint64 transferred = token.confidentialTransfer(to, sent);
        // If the token moved less than asked (it should not), give the difference back to daily.
        a.daily = FHE.add(a.daily, FHE.sub(sent, transferred));
        FHE.allow(transferred, a.dailyViewer);

        // 3. Cancel when asked and the tag matches.
        ebool tagOk = FHE.eq(tag, a.savingsTag);
        ebool doCancel = FHE.and(cancel, tagOk);
        a.epoch = FHE.select(doCancel, FHE.add(a.epoch, FHE.asEuint32(1)), a.epoch);
        FHE.allowThis(a.epoch);

        // 4. Write a new slot: the move amount, or zero if the tag is wrong.
        uint64 index = a.tail;
        Slot storage s = _slots[accountId][index];
        s.amount = FHE.select(tagOk, move, FHE.asEuint64(0));
        s.epoch = a.epoch;
        s.readyAt = uint64(block.timestamp) + _delay();
        FHE.allowThis(s.amount);
        a.tail = index + 1;

        // 5. Peek: the savings balance for the five-word holder, zero for everyone else.
        euint64 peek = FHE.select(tagOk, a.savings, FHE.asEuint64(0));
        FHE.allowThis(peek);
        FHE.allow(peek, peekViewer);
        _lastPeek[accountId] = peek;

        _allowBalances(a);
        emit Acted(accountId, to, index, peekViewer);
    }

    // ---------------------------------------------------------------------
    // Recovery
    // ---------------------------------------------------------------------

    /// @notice Recovery paper: cuts off the old phone, replaces the daily viewer and the savings tag,
    ///         and cancels every pending move. Balances are re-encrypted into new handles so that
    ///         old viewers keep no access to the new values.
    function recover(
        uint256 accountId,
        address newPhoneKey,
        address newDailyViewer,
        bytes32 newSalt,
        externalEuint128 encNewTag,
        bytes calldata inputProof
    ) external {
        Account storage a = _account(accountId);
        if (msg.sender != a.recoveryKey) revert NotRecoveryKey();
        if (newPhoneKey == address(0) || newDailyViewer == address(0)) revert ZeroAddress();
        if (newPhoneKey != a.phoneKey && accountOfPhoneKey[newPhoneKey] != 0) revert KeyInUse();

        delete accountOfPhoneKey[a.phoneKey];
        accountOfPhoneKey[newPhoneKey] = accountId;
        a.phoneKey = newPhoneKey;
        a.dailyViewer = newDailyViewer;
        a.salt = newSalt;

        a.savingsTag = FHE.fromExternal(encNewTag, inputProof);
        FHE.allowThis(a.savingsTag);

        // Cancel every pending move.
        a.epoch = FHE.add(a.epoch, FHE.asEuint32(1));
        FHE.allowThis(a.epoch);

        // New handles for the balances, readable only by the new viewers.
        a.daily = FHE.add(a.daily, FHE.asEuint64(0));
        a.savings = FHE.add(a.savings, FHE.asEuint64(0));
        _allowBalances(a);

        emit Recovered(accountId, newPhoneKey);
    }

    // ---------------------------------------------------------------------
    // Views (handles only; values stay encrypted)
    // ---------------------------------------------------------------------

    function getAccount(
        uint256 accountId
    )
        external
        view
        returns (
            address phoneKey,
            address recoveryKey,
            address dailyViewer,
            bytes32 salt,
            uint64 head,
            uint64 tail
        )
    {
        Account storage a = _account(accountId);
        return (a.phoneKey, a.recoveryKey, a.dailyViewer, a.salt, a.head, a.tail);
    }

    function dailyOf(uint256 accountId) external view returns (euint64) {
        return _account(accountId).daily;
    }

    function savingsOf(uint256 accountId) external view returns (euint64) {
        return _account(accountId).savings;
    }

    /// @notice Handle of the peek written by the latest act. Only that act's peekViewer may decrypt it.
    function lastPeekOf(uint256 accountId) external view returns (euint64) {
        _account(accountId);
        return _lastPeek[accountId];
    }

    function slotOf(uint256 accountId, uint256 index) external view returns (euint64 amount, uint64 readyAt) {
        Slot storage s = _slots[accountId][index];
        return (s.amount, s.readyAt);
    }

    // ---------------------------------------------------------------------
    // Internal
    // ---------------------------------------------------------------------

    function _settle(uint256 accountId, Account storage a) private {
        uint64 head = a.head;
        uint64 tail = a.tail;
        for (uint256 i = 0; i < SETTLE_PER_ACT; i++) {
            if (head >= tail) break;
            Slot storage s = _slots[accountId][head];
            if (s.readyAt > block.timestamp) break;

            ebool sameEpoch = FHE.eq(s.epoch, a.epoch);
            ebool covered = FHE.le(s.amount, a.savings);
            euint64 newDaily = FHE.add(a.daily, s.amount);
            ebool noWrap = FHE.ge(newDaily, a.daily);
            ebool valid = FHE.and(FHE.and(sameEpoch, covered), noWrap);
            euint64 moved = FHE.select(valid, s.amount, FHE.asEuint64(0));
            a.savings = FHE.sub(a.savings, moved);
            a.daily = FHE.add(a.daily, moved);

            // A slot settles once.
            s.amount = FHE.asEuint64(0);
            FHE.allowThis(s.amount);
            head++;
        }
        a.head = head;
        FHE.allowThis(a.savings);
        FHE.allowThis(a.daily);
    }

    function _allowBalances(Account storage a) private {
        FHE.allowThis(a.daily);
        FHE.allow(a.daily, a.dailyViewer);
        FHE.allowThis(a.savings);
    }

    function _account(uint256 accountId) private view returns (Account storage a) {
        a = _accounts[accountId];
        if (a.phoneKey == address(0)) revert UnknownAccount();
    }
}
