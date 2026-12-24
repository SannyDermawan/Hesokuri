// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {HesokuriCore} from "./HesokuriCore.sol";
import {IConfidentialToken} from "./interfaces/IConfidentialToken.sol";

/// @title HesokuriDemo
/// @notice DEMO CONTRACT. Same logic as Hesokuri, but savings move after 2 minutes so a visitor
///         can watch a move finish. Never use it for anything but the demo.
contract HesokuriDemo is ZamaBscConfig, HesokuriCore {
    string public constant LABEL = "Demo contract: 2 minute wait";

    constructor(IConfidentialToken token_) HesokuriCore(token_) {}

    function _delay() internal pure override returns (uint64) {
        return 2 minutes;
    }

    function _claimDelay() internal pure override returns (uint64) {
        return 2 minutes;
    }
}
