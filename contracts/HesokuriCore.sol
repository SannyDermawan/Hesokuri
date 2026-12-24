// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint32, euint64, euint128, externalEbool, externalEuint64, externalEuint128} from "@fhevm/solidity/lib/FHE.sol";
import {IConfidentialToken} from "./interfaces/IConfidentialToken.sol";

/// @title HesokuriCore
/// @notice A wallet with two encrypted balances. A PIN or a password opens the everyday balance, five secret words open
///         the savings. Savings can only move into the everyday balance after a fixed waiting time, and every action uses
///         the same `act` function, so that sending, moving either way, cancelling and refreshing look alike on chain.
/// @dev    There is no owner, no pause, no upgrade and no admin withdrawal. The waiting time comes from `_delay()`, a pure
///         function that each deployable contract fixes at compile time.
///
///         Reading savings: there is no fixed savings viewer. Zama's gateway records every user decryption request publicly
///         together with the requesting address, so a fixed viewer would show when savings are opened. Instead every `act`
///         takes a fresh, one-time `peekViewer` and grants it a "peek": the savings balance if the tag matches, an encrypted
///         zero otherwise. The app decrypts the peek after every action, used or not.
///
///         Who wins when keys are lost or stolen. Three things can prove who owns an account:
///           P  the phone key, on the device behind the PIN
///           R  the recovery key, made from the 12 words on paper
///           W  the words key, made from the 5 secret words (kept only as an address here)
///         R + W: every key is replaced at once, the paper included. Older copies of the 12 words are worthless after that.
///         R alone: asks for the account. The old phone stops at once and the keys change after the waiting time.
///         P + W: stops such a request, and replaces the paper after its waiting time. Until then R alone can ask for nothing.
///         So a found or photographed paper is never enough against someone who still knows the five secret words.
abstract contract HesokuriCore {
    /// @notice Maximum number of matured move requests settled inside one `act`.
    uint256 public constant SETTLE_PER_ACT = 4;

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
        euint64 received; // running total of what other accounts sent here, for the holder's own list
        address wordsKey; // address of the key made from the five secret words, or a random one when they were skipped
        uint64 nonce; // makes every signature by the words key work once
        address nextRecoveryKey; // a new paper that takes over at `nextRecoveryAt`
        uint64 nextRecoveryAt;
        uint64 claimAt; // when a request by the paper alone may finish, 0 = none
    }

    /// @notice The keys an account gets when they are replaced.
    struct Keys {
        address phoneKey;
        address dailyViewer;
        bytes32 salt;
        address recoveryKey;
        address wordsKey;
        bytes recoveryProof; // signature by the new recovery key, so nobody can name a key that is not theirs
    }

    struct Claim {
        address phoneKey;
        address dailyViewer;
        bytes32 salt;
        address recoveryKey;
        address wordsKey;
        euint128 savingsTag;
    }

    IConfidentialToken public immutable token;

    uint256 public accountCount;
    mapping(uint256 => Account) private _accounts;
    mapping(uint256 => mapping(uint256 => Slot)) private _slots;
    mapping(address => uint256) public accountOfPhoneKey; // 0 = none (ids start at 1)
    mapping(address => uint256) public accountOfRecoveryKey; // 0 = none. Every key here has proven that it exists
    mapping(uint256 => Claim) private _claims;
    mapping(uint256 => euint64) private _lastPeek;

    event AccountCreated(uint256 indexed accountId, address indexed phoneKey, address indexed recoveryKey);
    event Deposited(uint256 indexed accountId, address indexed from);
    event Acted(uint256 indexed accountId, address indexed to, uint64 slotIndex, address peekViewer);
    event RecoveryAsked(uint256 indexed accountId, address indexed newPhoneKey, uint64 readyAt);
    event RecoveryStopped(uint256 indexed accountId);
    event PaperReplaced(uint256 indexed accountId, address indexed newRecoveryKey, uint64 readyAt);
    event Recovered(uint256 indexed accountId, address indexed newPhoneKey);

    error NotPhoneKey();
    error NotRecoveryKey();
    error UnknownAccount();
    error KeyInUse();
    error ZeroAddress();
    error BadSignature();
    error AlreadyAsked();
    error NothingAsked();
    error TooEarly();
    error RecoveryPending();

    constructor(IConfidentialToken token_) {
        token = token_;
    }

    /// @dev Waiting time for a savings move. Fixed per deployed contract.
    function _delay() internal pure virtual returns (uint64);

    /// @notice Waiting time in seconds for a savings move in this contract.
    function delay() external pure returns (uint64) {
        return _delay();
    }

    /// @dev Waiting time when only the paper asks for an account. Fixed per deployed contract.
    function _claimDelay() internal pure virtual returns (uint64);

    /// @notice Waiting time in seconds when only the paper asks for an account.
    function claimDelay() external pure returns (uint64) {
        return _claimDelay();
    }

    // ---------------------------------------------------------------------
    // Account set-up
    // ---------------------------------------------------------------------

    /// @notice Creates an account. Called by the phone key. Every account gets a savings slot and a words key, whether they
    ///         are used or not: a user who skips the five words still sends a random tag and a random address.
    function createAccount(
        address recoveryKey,
        address wordsKey,
        address dailyViewer,
        bytes32 salt,
        bytes calldata recoveryProof,
        externalEuint128 encTag,
        bytes calldata inputProof
    ) external returns (uint256 accountId) {
        if (recoveryKey == address(0) || dailyViewer == address(0) || wordsKey == address(0)) revert ZeroAddress();
        if (accountOfPhoneKey[msg.sender] != 0 || accountOfRecoveryKey[recoveryKey] != 0) revert KeyInUse();
        _requireRecoveryProof(recoveryKey, msg.sender, recoveryProof);

        accountId = ++accountCount;
        Account storage a = _accounts[accountId];
        a.phoneKey = msg.sender;
        a.recoveryKey = recoveryKey;
        a.wordsKey = wordsKey;
        a.dailyViewer = dailyViewer;
        a.salt = salt;
        accountOfPhoneKey[msg.sender] = accountId;
        accountOfRecoveryKey[recoveryKey] = accountId;

        a.savingsTag = FHE.fromExternal(encTag, inputProof);
        FHE.allowThis(a.savingsTag);

        a.daily = FHE.asEuint64(0);
        a.savings = FHE.asEuint64(0);
        a.received = FHE.asEuint64(0);
        a.epoch = FHE.asEuint32(0);
        _allowBalances(a);
        _allowReceived(a);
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

    /// @notice Every action goes through here: send, move savings to everyday, move everyday to savings, cancel, refresh.
    /// @param to         Public recipient. Everything that is not a send names the caller. An address that is the phone key of
    ///                   an account here is paid inside this contract, straight into that account's everyday balance.
    /// @param peekViewer A fresh one-time address. It may decrypt this action's peek handle.
    /// @param encAmount  Encrypted amount to send from everyday money (0 if not sending).
    /// @param encMove    Encrypted amount to move from savings to everyday money after the delay (0 if not moving).
    /// @param encSave    Encrypted amount to put from everyday money into savings now (0 if not saving).
    /// @param encTag     Encrypted tag. Made from the five words for move, save and cancel, random otherwise.
    /// @param encCancel  Encrypted flag. True cancels every pending move when the tag matches, also one whose time is up.
    function act(
        uint256 accountId,
        address to,
        address peekViewer,
        externalEuint64 encAmount,
        externalEuint64 encMove,
        externalEuint64 encSave,
        externalEuint128 encTag,
        externalEbool encCancel,
        bytes calldata inputProof
    ) external {
        Account storage a = _account(accountId);
        if (msg.sender != a.phoneKey) revert NotPhoneKey();
        // The paper asked for this account on another phone: nothing leaves until that is stopped or finished.
        if (a.claimAt != 0 && _claims[accountId].phoneKey != a.phoneKey) revert RecoveryPending();

        euint64 move = FHE.fromExternal(encMove, inputProof);
        ebool tagOk = FHE.eq(FHE.fromExternal(encTag, inputProof), a.savingsTag);

        // 1. Cancel first, so that a request whose time is just up can still be stopped.
        ebool doCancel = FHE.and(FHE.fromExternal(encCancel, inputProof), tagOk);
        a.epoch = FHE.select(doCancel, FHE.add(a.epoch, 1), a.epoch);
        FHE.allowThis(a.epoch);

        // 2. Settle up to SETTLE_PER_ACT matured slots. `readyAt` is public, so this `if` only reads
        //    public data. Every act writes a slot, so slot timing is the same for every user.
        _settle(accountId, a);

        // 3. Send from everyday money if it is enough, otherwise send zero. Never revert on balance.
        _send(a, to, FHE.fromExternal(encAmount, inputProof));

        // 4. Put everyday money into savings, only for the five-word holder and only if it is enough.
        euint64 save = FHE.fromExternal(encSave, inputProof);
        euint64 saved = FHE.select(FHE.and(tagOk, FHE.le(save, a.daily)), save, FHE.asEuint64(0));
        a.daily = FHE.sub(a.daily, saved);
        a.savings = FHE.add(a.savings, saved);

        // 5. Write a new slot: the move amount, or zero if the tag is wrong.
        uint64 index = a.tail;
        Slot storage s = _slots[accountId][index];
        s.amount = FHE.select(tagOk, move, FHE.asEuint64(0));
        s.epoch = a.epoch;
        s.readyAt = uint64(block.timestamp) + _delay();
        FHE.allowThis(s.amount);
        a.tail = index + 1;

        // 6. Peek: the savings balance for the five-word holder, zero for everyone else.
        euint64 peek = FHE.select(tagOk, a.savings, FHE.asEuint64(0));
        FHE.allowThis(peek);
        FHE.allow(peek, peekViewer);
        _lastPeek[accountId] = peek;

        _allowBalances(a);
        emit Acted(accountId, to, index, peekViewer);
    }

    // ---------------------------------------------------------------------
    // Lost and stolen keys (see the notes at the top)
    // ---------------------------------------------------------------------

    /// @notice Called by the recovery key (the 12 words). With a signature by the words key (the 5 secret words) every key is
    ///         replaced at once. With an empty signature it is a request that can finish after `claimDelay()`.
    function recover(
        uint256 accountId,
        Keys calldata k,
        externalEuint128 encNewTag,
        bytes calldata inputProof,
        bytes calldata wordsSignature
    ) external {
        Account storage a = _account(accountId);
        _rollPaper(a);
        if (msg.sender != a.recoveryKey) revert NotRecoveryKey();
        _checkKeys(a, k);
        euint128 tag = FHE.fromExternal(encNewTag, inputProof);
        Claim memory c = Claim(k.phoneKey, k.dailyViewer, k.salt, k.recoveryKey, k.wordsKey, tag);

        if (wordsSignature.length != 0) {
            if (_signer(recoverHash(accountId, k, encNewTag), wordsSignature) != a.wordsKey) revert BadSignature();
            _replaceKeys(accountId, a, c);
            return;
        }
        // The paper alone. The first request stands, and while a new paper is on its way the old one cannot ask.
        if (a.claimAt != 0 || a.nextRecoveryAt != 0) revert AlreadyAsked();
        FHE.allowThis(tag);
        _claims[accountId] = c;
        a.claimAt = uint64(block.timestamp) + _claimDelay();
        emit RecoveryAsked(accountId, k.phoneKey, a.claimAt);
    }

    /// @notice Finishes a request of the paper alone, once its time is up. Anyone may call it; the keys are already fixed.
    function finishRecovery(uint256 accountId) external {
        Account storage a = _account(accountId);
        if (a.claimAt == 0) revert NothingAsked();
        if (block.timestamp < a.claimAt) revert TooEarly();
        _replaceKeys(accountId, a, _claims[accountId]);
    }

    /// @notice Called by the phone key with a signature by the words key. Stops a request of the paper, if there is one, and
    ///         replaces the paper after `claimDelay()`. The old paper with the words can still take over during that time,
    ///         so a robber who holds the phone and was told the words cannot shut the owner out at once.
    function replacePaper(
        uint256 accountId,
        address newRecoveryKey,
        bytes calldata recoveryProof,
        bytes calldata wordsSignature
    ) external {
        Account storage a = _account(accountId);
        if (msg.sender != a.phoneKey) revert NotPhoneKey();
        _rollPaper(a);
        if (newRecoveryKey == address(0)) revert ZeroAddress();
        if (accountOfRecoveryKey[newRecoveryKey] != 0) revert KeyInUse();
        _requireRecoveryProof(newRecoveryKey, a.phoneKey, recoveryProof);
        if (_signer(paperHash(accountId, newRecoveryKey), wordsSignature) != a.wordsKey) revert BadSignature();
        a.nonce++;
        if (a.claimAt != 0) {
            a.claimAt = 0;
            delete _claims[accountId];
            emit RecoveryStopped(accountId);
        }
        if (a.nextRecoveryAt != 0) delete accountOfRecoveryKey[a.nextRecoveryKey];
        accountOfRecoveryKey[newRecoveryKey] = accountId; // reserved, so the new paper finds its account right away
        a.nextRecoveryKey = newRecoveryKey;
        a.nextRecoveryAt = uint64(block.timestamp) + _claimDelay();
        emit PaperReplaced(accountId, newRecoveryKey, a.nextRecoveryAt);
    }

    /// @notice What the words key signs in `recover`.
    function recoverHash(uint256 accountId, Keys calldata k, externalEuint128 encNewTag) public view returns (bytes32) {
        return
            _signed(
                keccak256(
                    abi.encode(
                        "Hesokuri: replace every key",
                        block.chainid,
                        address(this),
                        accountId,
                        _accounts[accountId].nonce,
                        keccak256(abi.encode(k.phoneKey, k.dailyViewer, k.salt, k.recoveryKey, k.wordsKey)),
                        externalEuint128.unwrap(encNewTag)
                    )
                )
            );
    }

    /// @notice What the words key signs in `replacePaper`.
    function paperHash(uint256 accountId, address newRecoveryKey) public view returns (bytes32) {
        return
            _signed(
                keccak256(
                    abi.encode("Hesokuri: replace the paper", block.chainid, address(this), accountId, _accounts[accountId].nonce, newRecoveryKey)
                )
            );
    }

    /// @notice What a recovery key signs to show that it exists and belongs with this phone key.
    function recoveryProofHash(address recoveryKey, address phoneKey) public view returns (bytes32) {
        return _signed(keccak256(abi.encode("Hesokuri: this is my recovery key", block.chainid, address(this), recoveryKey, phoneKey)));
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
        return (a.phoneKey, _paperInForce(a), a.dailyViewer, a.salt, a.head, a.tail);
    }

    /// @notice Everything public about replacing keys. Fields are 0 when nothing is on its way. `claimSalt` lets a phone tell its
    ///         own request from one that somebody else made in the name of the same phone.
    function recoveryOf(
        uint256 accountId
    ) external view returns (address wordsKey, uint64 nonce, address claimPhoneKey, uint64 claimReadyAt, address nextRecoveryKey, uint64 nextRecoveryAt, bytes32 claimSalt) {
        Account storage a = _account(accountId);
        bool rolled = _paperInForce(a) != a.recoveryKey;
        return (a.wordsKey, a.nonce, _claims[accountId].phoneKey, a.claimAt, rolled ? address(0) : a.nextRecoveryKey, rolled ? 0 : a.nextRecoveryAt, _claims[accountId].salt);
    }

    /// @notice Handle of the running total that other accounts sent to this one.
    function receivedOf(uint256 accountId) external view returns (euint64) {
        return _account(accountId).received;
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

    /// @dev Takes `amount` from everyday money and gives it to `to`. A recipient with an account here is paid inside the
    ///      contract, at no cost to them. Balances cannot overflow: together they never exceed the tokens held here, and the
    ///      token keeps its own total in 64 bits.
    function _send(Account storage a, address to, euint64 amount) private {
        euint64 sent = FHE.select(FHE.le(amount, a.daily), amount, FHE.asEuint64(0));
        a.daily = FHE.sub(a.daily, sent);
        uint256 toId = accountOfPhoneKey[to];
        if (toId != 0) {
            Account storage b = _accounts[toId]; // may be the same account
            b.daily = FHE.add(b.daily, sent);
            b.received = FHE.add(b.received, sent);
            _allowBalances(b);
            _allowReceived(b);
        } else {
            FHE.allowTransient(sent, address(token));
            euint64 transferred = token.confidentialTransfer(to, sent);
            // If the token moved less than asked (it should not), give the difference back.
            a.daily = FHE.add(a.daily, FHE.sub(sent, transferred));
        }
    }

    function _replaceKeys(uint256 accountId, Account storage a, Claim memory c) private {
        if (c.phoneKey != a.phoneKey) {
            if (accountOfPhoneKey[c.phoneKey] != 0) revert KeyInUse();
            delete accountOfPhoneKey[a.phoneKey];
            accountOfPhoneKey[c.phoneKey] = accountId;
            a.phoneKey = c.phoneKey;
        }
        if (accountOfRecoveryKey[c.recoveryKey] != 0) revert KeyInUse();
        delete accountOfRecoveryKey[a.recoveryKey];
        if (a.nextRecoveryAt != 0) delete accountOfRecoveryKey[a.nextRecoveryKey];
        accountOfRecoveryKey[c.recoveryKey] = accountId;
        a.recoveryKey = c.recoveryKey;
        a.wordsKey = c.wordsKey;
        a.dailyViewer = c.dailyViewer;
        a.salt = c.salt;
        a.savingsTag = c.savingsTag;
        FHE.allowThis(a.savingsTag);
        a.nonce++;
        a.nextRecoveryKey = address(0);
        a.nextRecoveryAt = 0;
        a.claimAt = 0;
        delete _claims[accountId];

        // Cancel every pending move.
        a.epoch = FHE.add(a.epoch, 1);
        FHE.allowThis(a.epoch);

        // New handles for the balances, readable only by the new viewers.
        a.daily = FHE.add(a.daily, FHE.asEuint64(0));
        a.savings = FHE.add(a.savings, FHE.asEuint64(0));
        a.received = FHE.asEuint64(0);
        _allowBalances(a);
        _allowReceived(a);

        emit Recovered(accountId, c.phoneKey);
    }

    /// @dev The recovery key that counts right now: the new paper once its waiting time is over.
    function _paperInForce(Account storage a) private view returns (address) {
        return a.nextRecoveryAt != 0 && block.timestamp >= a.nextRecoveryAt ? a.nextRecoveryKey : a.recoveryKey;
    }

    function _rollPaper(Account storage a) private {
        if (a.nextRecoveryAt == 0 || block.timestamp < a.nextRecoveryAt) return;
        delete accountOfRecoveryKey[a.recoveryKey];
        a.recoveryKey = a.nextRecoveryKey;
        a.nextRecoveryKey = address(0);
        a.nextRecoveryAt = 0;
    }

    function _checkKeys(Account storage a, Keys calldata k) private view {
        if (k.phoneKey == address(0) || k.dailyViewer == address(0) || k.recoveryKey == address(0) || k.wordsKey == address(0)) revert ZeroAddress();
        if (k.phoneKey != a.phoneKey && accountOfPhoneKey[k.phoneKey] != 0) revert KeyInUse();
        if (accountOfRecoveryKey[k.recoveryKey] != 0) revert KeyInUse();
        _requireRecoveryProof(k.recoveryKey, k.phoneKey, k.recoveryProof);
    }

    function _requireRecoveryProof(address recoveryKey, address phoneKey, bytes calldata proof) private view {
        if (_signer(recoveryProofHash(recoveryKey, phoneKey), proof) != recoveryKey) revert BadSignature();
    }

    function _signed(bytes32 h) private pure returns (bytes32) {
        return keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", h));
    }

    /// @dev Returns the signer, and never address(0).
    function _signer(bytes32 h, bytes calldata sig) private pure returns (address who) {
        if (sig.length != 65) revert BadSignature();
        bytes32 r = bytes32(sig[0:32]);
        bytes32 s = bytes32(sig[32:64]);
        // Only the lower half of the curve, so one signature has one form.
        if (uint256(s) > 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0) revert BadSignature();
        who = ecrecover(h, uint8(sig[64]), r, s);
        if (who == address(0)) revert BadSignature();
    }

    function _allowReceived(Account storage a) private {
        FHE.allowThis(a.received);
        FHE.allow(a.received, a.dailyViewer);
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
