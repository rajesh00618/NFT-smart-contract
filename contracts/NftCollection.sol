// SPDX-License-Identifier: MIT
pragma solidity ^0.8.9;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

/// @title NftCollection - A simple ERC-721 collection with max supply, owner mint, pausing and baseURI support
contract NftCollection is ERC721, Pausable, Ownable {
    using Counters for Counters.Counter;

    uint256 public immutable maxSupply;
    Counters.Counter private _mintedCounter;

    // Optional per-token URIs, fallback to baseURI + tokenId if baseURI is set
    string private _baseTokenURI;
    mapping(uint256 => string) private _tokenURIs;

    /// @notice Construct the collection
    /// @param name_ Token name
    /// @param symbol_ Token symbol
    /// @param maxSupply_ Maximum number of tokens in the collection (must be > 0)
    /// @param baseURI_ Optional base URI used for tokenURI if per-token URI not provided
    constructor(
        string memory name_,
        string memory symbol_,
        uint256 maxSupply_,
        string memory baseURI_
    ) ERC721(name_, symbol_) {
        require(maxSupply_ > 0, "NftCollection: maxSupply must be > 0");
        maxSupply = maxSupply_;
        _baseTokenURI = baseURI_;
    }

    /// @notice Mint a token (owner only). tokenId must be within [1..maxSupply].
    /// @param to Recipient address
    /// @param tokenId Token ID to mint
    /// @param tokenURI_ Optional per-token metadata URI (empty to use baseURI)
    function safeMint(address to, uint256 tokenId, string memory tokenURI_) external onlyOwner whenNotPaused {
        require(to != address(0), "NftCollection: mint to zero address");
        require(tokenId > 0 && tokenId <= maxSupply, "NftCollection: tokenId out of range");
        require(!_exists(tokenId), "NftCollection: token already minted");
        require(totalSupply() + 1 <= maxSupply, "NftCollection: max supply reached");

        _safeMint(to, tokenId);
        if (bytes(tokenURI_).length > 0) {
            _tokenURIs[tokenId] = tokenURI_;
            emit URISet(tokenId, tokenURI_);
        }

        _mintedCounter.increment();
    }

    /// @notice Burn a token. Only owner of token or approved operator can burn.
    function burn(uint256 tokenId) external {
        require(_isApprovedOrOwner(_msgSender(), tokenId), "NftCollection: caller not owner nor approved");
        _burn(tokenId);
        // decrement minted counter (Counters supports decrement in recent OZ)
        _mintedCounter.decrement();
        if (bytes(_tokenURIs[tokenId]).length != 0) {
            delete _tokenURIs[tokenId];
            emit URISet(tokenId, "");
        }
    }

    /// @notice Pause minting & transfers (owner).
    function pause() external onlyOwner {
        _pause();
    }

    /// @notice Unpause (owner).
    function unpause() external onlyOwner {
        _unpause();
    }

    /// @notice Returns total minted supply (active tokens)
    function totalSupply() public view returns (uint256) {
        return _mintedCounter.current();
    }

    /// @notice Sets base URI (owner only)
    function setBaseURI(string memory newBaseURI) external onlyOwner {
        _baseTokenURI = newBaseURI;
    }

    /// @notice Sets per-token URI (owner only)
    function setTokenURI(uint256 tokenId, string memory tokenURI_) external onlyOwner {
        require(_exists(tokenId), "NftCollection: URI set for nonexistent token");
        _tokenURIs[tokenId] = tokenURI_;
        emit URISet(tokenId, tokenURI_);
    }

    /// @notice tokenURI resolution: per-token URI overrides baseURI + tokenId
    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        require(_exists(tokenId), "NftCollection: URI query for nonexistent token");
        string memory per = _tokenURIs[tokenId];
        if (bytes(per).length != 0) {
            return per;
        }
        string memory base = _baseTokenURI;
        if (bytes(base).length == 0) {
            return "";
        }
        return string(abi.encodePacked(base, _toString(tokenId)));
    }

    /// @dev internal string conversion (uint256 -> string)
    function _toString(uint256 value) internal pure returns (string memory) {
        if (value == 0) {
            return "0";
        }
        uint256 temp = value;
        uint256 digits;
        while (temp != 0) {
            digits++;
            temp /= 10;
        }
        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            digits -= 1;
            buffer[digits] = bytes1(uint8(48 + uint256(value % 10)));
            value /= 10;
        }
        return string(buffer);
    }

    /// @dev Override required by OpenZeppelin (4.x) with batchSize parameter; prevent transfer while paused
    function _beforeTokenTransfer(address from, address to, uint256 tokenId, uint256 batchSize) internal override whenNotPaused {
        super._beforeTokenTransfer(from, to, tokenId, batchSize);
    }

    /// @dev Expose existence check for tests or callers
    function exists(uint256 tokenId) external view returns (bool) {
        return _exists(tokenId);
    }

    /// @notice Emitted when a per-token URI is set or cleared.
    event URISet(uint256 indexed tokenId, string uri);
}
