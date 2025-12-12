const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("NftCollection", function () {
  let NftCollection, nft;
  let owner, addr1, addr2, operator;
  const NAME = "DemoNFT";
  const SYMBOL = "DNFT";
  const MAX_SUPPLY = 5;
  const BASE_URI = "https://example.com/meta/";

  beforeEach(async function () {
    [owner, addr1, addr2, operator] = await ethers.getSigners();
    NftCollection = await ethers.getContractFactory("NftCollection");
    nft = await NftCollection.deploy(NAME, SYMBOL, MAX_SUPPLY, BASE_URI);
    await nft.deployed();
  });

  describe("initialization", function () {
    it("has correct name, symbol, maxSupply and totalSupply 0", async function () {
      expect(await nft.name()).to.equal(NAME);
      expect(await nft.symbol()).to.equal(SYMBOL);
      expect(await nft.maxSupply()).to.equal(MAX_SUPPLY);
      expect(await nft.totalSupply()).to.equal(0);
    });
  });

  describe("minting", function () {
    it("owner can mint within range", async function () {
      await expect(nft.safeMint(addr1.address, 1, ""))
        .to.emit(nft, "Transfer")
        .withArgs(ethers.constants.AddressZero, addr1.address, 1);

      expect(await nft.ownerOf(1)).to.equal(addr1.address);
      expect(await nft.totalSupply()).to.equal(1);
      expect(await nft.balanceOf(addr1.address)).to.equal(1);
    });

    it("reverts when non-owner tries to mint", async function () {
      await expect(nft.connect(addr1).safeMint(addr1.address, 2, ""))
        .to.be.revertedWith("Ownable: caller is not the owner");
    });

    it("reverts when minting duplicate tokenId", async function () {
      await nft.safeMint(addr1.address, 1, "");
      await expect(nft.safeMint(addr2.address, 1, "")).to.be.revertedWith("NftCollection: token already minted");
    });

    it("reverts when tokenId out of range", async function () {
      await expect(nft.safeMint(addr1.address, 0, "")).to.be.revertedWith("NftCollection: tokenId out of range");
      await expect(nft.safeMint(addr1.address, MAX_SUPPLY + 1, "")).to.be.revertedWith("NftCollection: tokenId out of range");
    });

    it("reverts when minting beyond max supply", async function () {
      // mint MAX_SUPPLY tokens with ids 1..MAX_SUPPLY
      for (let i = 1; i <= MAX_SUPPLY; i++) {
        await nft.safeMint(owner.address, i, "");
      }
      expect(await nft.totalSupply()).to.equal(MAX_SUPPLY);

      // any further mint should revert
      await expect(nft.safeMint(owner.address, MAX_SUPPLY, "")).to.be.revertedWith("NftCollection: token already minted");
      await expect(nft.safeMint(owner.address, MAX_SUPPLY + 1, "")).to.be.revertedWith("NftCollection: tokenId out of range");
    });

    it("owner can pause/unpause minting and transfers", async function () {
      await nft.pause();
      await expect(nft.safeMint(addr1.address, 1, "")).to.be.revertedWith("Pausable: paused");
      await nft.unpause();
      await nft.safeMint(addr1.address, 1, "");
      expect(await nft.ownerOf(1)).to.equal(addr1.address);
    });

    it("set and returns tokenURI based on base URI", async function () {
      await nft.safeMint(addr1.address, 1, "");
      expect(await nft.tokenURI(1)).to.equal(BASE_URI + "1");

      // per-token override
      await nft.setTokenURI(1, "ipfs://QmToken1");
      expect(await nft.tokenURI(1)).to.equal("ipfs://QmToken1");
    });
  });

  describe("transfers and approvals", function () {
    beforeEach(async function () {
      await nft.safeMint(addr1.address, 1, "");
      await nft.safeMint(addr1.address, 2, "");
    });

    it("owner can transfer token", async function () {
      await nft.connect(addr1).transferFrom(addr1.address, addr2.address, 1);
      expect(await nft.ownerOf(1)).to.equal(addr2.address);
      expect(await nft.balanceOf(addr1.address)).to.equal(1);
      expect(await nft.balanceOf(addr2.address)).to.equal(1);
    });

    it("approval flow: approve and transfer by approved", async function () {
      await nft.connect(addr1).approve(operator.address, 1);
      expect(await nft.getApproved(1)).to.equal(operator.address);

      await nft.connect(operator).transferFrom(addr1.address, addr2.address, 1);
      expect(await nft.ownerOf(1)).to.equal(addr2.address);
    });

    it("approvalForAll flow: operator can move tokens", async function () {
      await nft.connect(addr1).setApprovalForAll(operator.address, true);
      expect(await nft.isApprovedForAll(addr1.address, operator.address)).to.equal(true);

      await nft.connect(operator).transferFrom(addr1.address, addr2.address, 2);
      expect(await nft.ownerOf(2)).to.equal(addr2.address);
    });

    it("revoking approvals works", async function () {
      await nft.connect(addr1).approve(operator.address, 1);
      await nft.connect(addr1).approve(ethers.constants.AddressZero, 1); // clear approval
      expect(await nft.getApproved(1)).to.equal(ethers.constants.AddressZero);
    });

    it("reverts when transferring non-existent token", async function () {
      // Updated to match OpenZeppelin revert message for non-existent tokens
      await expect(nft.transferFrom(addr1.address, addr2.address, 999)).to.be.revertedWith("ERC721: invalid token ID");
    });

    it("burn updates balances and totalSupply", async function () {
      expect(await nft.totalSupply()).to.equal(2);
      await nft.connect(addr1).burn(1);
      expect(await nft.totalSupply()).to.equal(1);
      // Updated to match OZ v4.x revert message
      await expect(nft.ownerOf(1)).to.be.revertedWith("ERC721: invalid token ID");
    });
  });

  describe("events and gas", function () {
    it("emits events on approval and approvalForAll", async function () {
      await nft.safeMint(addr1.address, 1, "");
      await expect(nft.connect(addr1).approve(operator.address, 1))
        .to.emit(nft, "Approval")
        .withArgs(addr1.address, operator.address, 1);

      await expect(nft.connect(addr1).setApprovalForAll(operator.address, true))
        .to.emit(nft, "ApprovalForAll")
        .withArgs(addr1.address, operator.address, true);
    });

    it("gas for mint + transfer stays within reasonable bound", async function () {
      // This number is just a rough sanity check. Adjust depending on your environment.
      const MAX_GAS = 400_000;

      const tx1 = await nft.safeMint(addr1.address, 1, "");
      const rc1 = await tx1.wait();
      const gasMint = rc1.gasUsed.toNumber();

      const tx2 = await nft.connect(addr1).transferFrom(addr1.address, addr2.address, 1);
      const rc2 = await tx2.wait();
      const gasTransfer = rc2.gasUsed.toNumber();

      expect(gasMint + gasTransfer).to.be.lessThan(MAX_GAS);
    });
  });
});
