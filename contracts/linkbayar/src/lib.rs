//! LinkBayar — escrow satu kali bayar untuk kreator di Stellar.
//!
//! Kreator membuat link dengan harga (USDC). Pembeli membayar ke kontrak,
//! dana ditahan (escrow), konten dibuka. Dana cair ke kreator setelah pembeli
//! konfirmasi terima, atau otomatis setelah timeout 24 jam. Pembeli bisa
//! dispute sebelum timeout; admin (arbiter v1) memutuskan refund / release.
//!
//! Kontrak ini token-agnostic: alamat token USDC disimpan saat `initialize`,
//! jadi testnet -> mainnet tinggal ganti alamat token (USDC SAC resmi).

#![no_std]
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short, token::Client as TokenClient,
    Address, Env, String,
};

/// Timeout escrow: 24 jam, dalam detik (ledger timestamp).
const TIMEOUT_SECONDS: u64 = 86_400;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum LinkStatus {
    Open,
    Paid,
    Released,
    Refunded,
    Disputed,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Link {
    pub creator: Address,
    pub price: i128,
    pub title: String,
    pub buyer: Option<Address>,
    pub status: LinkStatus,
    pub paid_at: u64,
    pub release_after: u64,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    Token,
    Counter,
    Link(u64),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    InvalidPrice = 3,
    LinkNotFound = 4,
    NotOpen = 5,
    NotPaid = 6,
    NotDisputed = 7,
    NotBuyer = 8,
    NotAdmin = 9,
    TimeoutNotReached = 10,
}

#[contract]
pub struct LinkBayarContract;

fn require_initialized(env: &Env) -> Result<(Address, Address), Error> {
    let admin: Address = env
        .storage()
        .instance()
        .get(&DataKey::Admin)
        .ok_or(Error::NotInitialized)?;
    let token: Address = env
        .storage()
        .instance()
        .get(&DataKey::Token)
        .ok_or(Error::NotInitialized)?;
    Ok((admin, token))
}

fn read_link(env: &Env, link_id: u64) -> Result<Link, Error> {
    env.storage()
        .persistent()
        .get(&DataKey::Link(link_id))
        .ok_or(Error::LinkNotFound)
}

fn write_link(env: &Env, link_id: u64, link: &Link) {
    env.storage()
        .persistent()
        .set(&DataKey::Link(link_id), link);
}

/// Pindahkan `amount` token dari kontrak escrow ke `to`.
fn payout(env: &Env, token: &Address, to: &Address, amount: i128) {
    let client = TokenClient::new(env, token);
    client.transfer(&env.current_contract_address(), to, &amount);
}

#[contractimpl]
impl LinkBayarContract {
    /// Sekali saja: set admin (arbiter) dan alamat token USDC.
    pub fn initialize(env: Env, admin: Address, token: Address) -> Result<(), Error> {
        if env.storage().instance().has(&DataKey::Admin) {
            return Err(Error::AlreadyInitialized);
        }
        admin.require_auth();
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Token, &token);
        env.storage().instance().set(&DataKey::Counter, &0u64);
        Ok(())
    }

    /// Kreator membuat link berbayar. Kembalikan id link baru.
    pub fn create_link(
        env: Env,
        creator: Address,
        price: i128,
        title: String,
    ) -> Result<u64, Error> {
        require_initialized(&env)?;
        if price <= 0 {
            return Err(Error::InvalidPrice);
        }
        creator.require_auth();
        let counter: u64 = env
            .storage()
            .instance()
            .get(&DataKey::Counter)
            .unwrap_or(0);
        let link_id = counter + 1;
        env.storage()
            .instance()
            .set(&DataKey::Counter, &link_id);
        let link = Link {
            creator,
            price,
            title,
            buyer: None,
            status: LinkStatus::Open,
            paid_at: 0,
            release_after: 0,
        };
        write_link(&env, link_id, &link);
        Ok(link_id)
    }

    /// Pembeli membayar harga link. Dana masuk escrow kontrak.
    pub fn pay(env: Env, buyer: Address, link_id: u64) -> Result<(), Error> {
        let (_admin, token) = require_initialized(&env)?;
        let mut link = read_link(&env, link_id)?;
        if link.status != LinkStatus::Open {
            return Err(Error::NotOpen);
        }
        buyer.require_auth();
        let now = env.ledger().timestamp();
        let client = TokenClient::new(&env, &token);
        client.transfer(&buyer, &env.current_contract_address(), &link.price);
        link.buyer = Some(buyer.clone());
        link.status = LinkStatus::Paid;
        link.paid_at = now;
        link.release_after = now + TIMEOUT_SECONDS;
        write_link(&env, link_id, &link);
        env.events().publish(
            (symbol_short!("paid"), link_id),
            (buyer, link.price),
        );
        Ok(())
    }

    /// Pembeli konfirmasi sudah terima konten -> dana cair ke kreator.
    pub fn confirm_release(env: Env, buyer: Address, link_id: u64) -> Result<(), Error> {
        let (_admin, token) = require_initialized(&env)?;
        let mut link = read_link(&env, link_id)?;
        if link.status != LinkStatus::Paid {
            return Err(Error::NotPaid);
        }
        if link.buyer != Some(buyer.clone()) {
            return Err(Error::NotBuyer);
        }
        buyer.require_auth();
        payout(&env, &token, &link.creator, link.price);
        link.status = LinkStatus::Released;
        write_link(&env, link_id, &link);
        env.events().publish(
            (symbol_short!("released"), link_id),
            (link.creator.clone(), link.price),
        );
        Ok(())
    }

    /// Siapa pun boleh memanggil setelah timeout: dana cair ke kreator.
    pub fn timeout_release(env: Env, link_id: u64) -> Result<(), Error> {
        let (_admin, token) = require_initialized(&env)?;
        let mut link = read_link(&env, link_id)?;
        if link.status != LinkStatus::Paid {
            return Err(Error::NotPaid);
        }
        if env.ledger().timestamp() < link.release_after {
            return Err(Error::TimeoutNotReached);
        }
        payout(&env, &token, &link.creator, link.price);
        link.status = LinkStatus::Released;
        write_link(&env, link_id, &link);
        env.events().publish(
            (symbol_short!("released"), link_id),
            (link.creator.clone(), link.price),
        );
        Ok(())
    }

    /// Pembeli komplain sebelum timeout: bekukan, tunggu putusan admin.
    pub fn dispute(env: Env, buyer: Address, link_id: u64) -> Result<(), Error> {
        require_initialized(&env)?;
        let mut link = read_link(&env, link_id)?;
        if link.status != LinkStatus::Paid {
            return Err(Error::NotPaid);
        }
        if link.buyer != Some(buyer.clone()) {
            return Err(Error::NotBuyer);
        }
        buyer.require_auth();
        link.status = LinkStatus::Disputed;
        write_link(&env, link_id, &link);
        env.events()
            .publish((symbol_short!("disputed"), link_id), buyer);
        Ok(())
    }

    /// Admin putuskan dispute: true = refund ke pembeli, false = release ke kreator.
    pub fn resolve_dispute(
        env: Env,
        admin: Address,
        link_id: u64,
        refund_buyer: bool,
    ) -> Result<(), Error> {
        let (stored_admin, token) = require_initialized(&env)?;
        if admin != stored_admin {
            return Err(Error::NotAdmin);
        }
        let mut link = read_link(&env, link_id)?;
        if link.status != LinkStatus::Disputed {
            return Err(Error::NotDisputed);
        }
        admin.require_auth();
        if refund_buyer {
            let buyer = link.buyer.clone().ok_or(Error::NotBuyer)?;
            payout(&env, &token, &buyer, link.price);
            link.status = LinkStatus::Refunded;
            write_link(&env, link_id, &link);
            env.events().publish(
                (symbol_short!("refunded"), link_id),
                (buyer, link.price),
            );
        } else {
            payout(&env, &token, &link.creator, link.price);
            link.status = LinkStatus::Released;
            write_link(&env, link_id, &link);
            env.events().publish(
                (symbol_short!("released"), link_id),
                (link.creator.clone(), link.price),
            );
        }
        Ok(())
    }

    /// Baca satu link (view).
    pub fn get_link(env: Env, link_id: u64) -> Result<Link, Error> {
        require_initialized(&env)?;
        read_link(&env, link_id)
    }
}

mod test;
