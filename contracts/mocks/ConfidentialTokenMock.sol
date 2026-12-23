// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @notice TEST ONLY. A minimal ERC-7984-style confidential token for local tests.
///         Anyone can mint. Transfers of more than the balance move zero, like ERC-7984.
contract ConfidentialTokenMock is ZamaBscConfig {
    mapping(address => euint64) private _balances;
    mapping(address => mapping(address => uint48)) private _operators;
    euint64 private _totalSupply;

    event ConfidentialTransfer(address indexed from, address indexed to, euint64 indexed amount);
    event OperatorSet(address indexed holder, address indexed operator, uint48 until);

    error NotAllowed();
    error NotOperator();

    function mint(address to, uint64 amount) external {
        euint64 a = FHE.asEuint64(amount);
        _balances[to] = FHE.add(_balances[to], a);
        _totalSupply = FHE.add(_totalSupply, a);
        FHE.allowThis(_balances[to]);
        FHE.allow(_balances[to], to);
        FHE.allowThis(_totalSupply);
    }

    function setOperator(address operator, uint48 until) external {
        _operators[msg.sender][operator] = until;
        emit OperatorSet(msg.sender, operator, until);
    }

    function isOperator(address holder, address spender) public view returns (bool) {
        return holder == spender || block.timestamp <= _operators[holder][spender];
    }

    function confidentialBalanceOf(address account) external view returns (euint64) {
        return _balances[account];
    }

    function confidentialTransfer(address to, euint64 amount) external returns (euint64) {
        if (!FHE.isSenderAllowed(amount)) revert NotAllowed();
        return _transfer(msg.sender, to, amount);
    }

    function confidentialTransfer(address to, externalEuint64 encAmount, bytes calldata proof) external returns (euint64) {
        return _transfer(msg.sender, to, FHE.fromExternal(encAmount, proof));
    }

    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64) {
        if (!FHE.isSenderAllowed(amount)) revert NotAllowed();
        if (!isOperator(from, msg.sender)) revert NotOperator();
        return _transfer(from, to, amount);
    }

    function _transfer(address from, address to, euint64 amount) private returns (euint64 sent) {
        ebool ok = FHE.le(amount, _balances[from]);
        sent = FHE.select(ok, amount, FHE.asEuint64(0));
        _balances[from] = FHE.sub(_balances[from], sent);
        _balances[to] = FHE.add(_balances[to], sent);
        FHE.allowThis(_balances[from]);
        FHE.allow(_balances[from], from);
        FHE.allowThis(_balances[to]);
        FHE.allow(_balances[to], to);
        FHE.allowThis(sent);
        FHE.allow(sent, msg.sender);
        FHE.allow(sent, from);
        FHE.allow(sent, to);
        emit ConfidentialTransfer(from, to, sent);
    }
}
