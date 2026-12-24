// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {HesokuriCore} from "./HesokuriCore.sol";
import {IConfidentialToken} from "./interfaces/IConfidentialToken.sol";

/// @title Hesokuri
/// @notice Savings move after 72 hours. Fixed in code: no owner, no setting, no upgrade.
contract Hesokuri is ZamaBscConfig, HesokuriCore {
    constructor(IConfidentialToken token_) HesokuriCore(token_) {}

    function _delay() internal pure override returns (uint64) {
        return 72 hours;
    }

    function _claimDelay() internal pure override returns (uint64) {
        return 7 days;
    }
}
