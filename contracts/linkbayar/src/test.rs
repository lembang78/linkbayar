//! Host-side unit tests for the LinkBayar escrow contract.
//! Run with `cargo test -p linkbayar` from the workspace root.

#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token::{StellarAssetClient, Client as TokenClient},
    Address, Env, String,
};

/// 1 USDC in stroops (USDC has 7 decimals).
const ONE_USDC: i128 = 10_000_000;

struct Setup {
    env: Env,
    contract_id: Address,
    admin: Address,
    creator: Address,
    buyer: Address,
    other: Address,
    token: Address,
}

fn setup() -> Setup {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_000_000);

    let admin = Address::generate(&env);
    let creator = Address::generate(&env);
    let buyer = Address::generate(&env);
    let other = Address::generate(&env);

    // Test token: Stellar Asset Contract minted by the test env (acts as tUSDC).
    let token = env
        .register_stellar_asset_contract_v2(admin.clone())
        .address();

    let contract_id = env.register(LinkBayarContract, ());
    let client = LinkBayarContractClient::new(&env, &contract_id);
    client.initialize(&admin, &token);

    // Give the buyer 100 USDC of test tokens.
    let sac = StellarAssetClient::new(&env, &token);
    sac.mint(&buyer, &(100 * ONE_USDC));

    Setup {
        env,
        contract_id,
        admin,
        creator,
        buyer,
        other,
        token,
    }
}

fn client(setup: &Setup) -> LinkBayarContractClient<'_> {
    LinkBayarContractClient::new(&setup.env, &setup.contract_id)
}

fn token_client(setup: &Setup) -> TokenClient<'_> {
    TokenClient::new(&setup.env, &setup.token)
}

fn make_paid_link(setup: &Setup, price: i128) -> u64 {
    let c = client(setup);
    let link_id = c.create_link(
        &setup.creator,
        &price,
        &String::from_str(&setup.env, "Ebook Strategi Jualan"),
    );
    c.pay(&setup.buyer, &link_id);
    link_id
}

#[test]
fn test_initialize_twice_fails() {
    let setup = setup();
    let c = client(&setup);
    assert!(c
        .try_initialize(&setup.admin, &setup.token)
        .is_err());
}

#[test]
fn test_create_link_invalid_price_fails() {
    let setup = setup();
    let c = client(&setup);
    assert!(c
        .try_create_link(
            &setup.creator,
            &0,
            &String::from_str(&setup.env, "Gratis"),
        )
        .is_err());
    assert!(c
        .try_create_link(
            &setup.creator,
            &-5,
            &String::from_str(&setup.env, "Negatif"),
        )
        .is_err());
}

#[test]
fn test_happy_path_pay_then_confirm_release() {
    let setup = setup();
    let link_id = make_paid_link(&setup, ONE_USDC);

    // Escrow holds the money; buyer paid.
    assert_eq!(
        token_client(&setup).balance(&setup.contract_id),
        ONE_USDC
    );
    assert_eq!(
        token_client(&setup).balance(&setup.buyer),
        99 * ONE_USDC
    );

    let link = client(&setup).get_link(&link_id);
    assert_eq!(link.status, LinkStatus::Paid);
    assert_eq!(link.buyer, Some(setup.buyer.clone()));
    assert_eq!(link.paid_at, 1_000_000);
    assert_eq!(link.release_after, 1_000_000 + 86_400);

    // Buyer confirms receipt -> creator gets paid.
    client(&setup).confirm_release(&setup.buyer, &link_id);
    assert_eq!(token_client(&setup).balance(&setup.creator), ONE_USDC);
    assert_eq!(token_client(&setup).balance(&setup.contract_id), 0);
    assert_eq!(
        client(&setup).get_link(&link_id).status,
        LinkStatus::Released
    );
}

#[test]
fn test_double_pay_fails() {
    let setup = setup();
    let link_id = make_paid_link(&setup, ONE_USDC);
    assert!(client(&setup).try_pay(&setup.buyer, &link_id).is_err());
}

#[test]
fn test_confirm_by_non_buyer_fails() {
    let setup = setup();
    let link_id = make_paid_link(&setup, ONE_USDC);
    assert!(client(&setup)
        .try_confirm_release(&setup.other, &link_id)
        .is_err());
    // State unchanged: still Paid, money still in escrow.
    assert_eq!(
        client(&setup).get_link(&link_id).status,
        LinkStatus::Paid
    );
    assert_eq!(
        token_client(&setup).balance(&setup.contract_id),
        ONE_USDC
    );
}

#[test]
fn test_confirm_before_pay_fails() {
    let setup = setup();
    let c = client(&setup);
    let link_id = c.create_link(
        &setup.creator,
        &ONE_USDC,
        &String::from_str(&setup.env, "Belum dibayar"),
    );
    assert!(c.try_confirm_release(&setup.buyer, &link_id).is_err());
}

#[test]
fn test_timeout_release_after_24h() {
    let setup = setup();
    let link_id = make_paid_link(&setup, 2 * ONE_USDC);

    // Too early: must fail.
    assert!(client(&setup).try_timeout_release(&link_id).is_err());

    // 24h later (exactly at release_after): succeeds.
    setup.env.ledger().set_timestamp(1_000_000 + 86_400);
    client(&setup).timeout_release(&link_id);
    assert_eq!(token_client(&setup).balance(&setup.creator), 2 * ONE_USDC);
    assert_eq!(
        client(&setup).get_link(&link_id).status,
        LinkStatus::Released
    );
}

#[test]
fn test_timeout_release_cannot_run_twice() {
    let setup = setup();
    let link_id = make_paid_link(&setup, ONE_USDC);
    setup.env.ledger().set_timestamp(1_000_000 + 86_400);
    client(&setup).timeout_release(&link_id);
    assert!(client(&setup).try_timeout_release(&link_id).is_err());
    // Creator paid exactly once.
    assert_eq!(token_client(&setup).balance(&setup.creator), ONE_USDC);
}

#[test]
fn test_dispute_then_refund() {
    let setup = setup();
    let link_id = make_paid_link(&setup, 3 * ONE_USDC);

    client(&setup).dispute(&setup.buyer, &link_id);
    assert_eq!(
        client(&setup).get_link(&link_id).status,
        LinkStatus::Disputed
    );

    // Timeout release is blocked while disputed.
    setup.env.ledger().set_timestamp(1_000_000 + 86_400);
    assert!(client(&setup).try_timeout_release(&link_id).is_err());

    // Admin refunds the buyer.
    client(&setup).resolve_dispute(&setup.admin, &link_id, &true);
    assert_eq!(
        token_client(&setup).balance(&setup.buyer),
        100 * ONE_USDC
    );
    assert_eq!(
        client(&setup).get_link(&link_id).status,
        LinkStatus::Refunded
    );
}

#[test]
fn test_dispute_then_release_to_creator() {
    let setup = setup();
    let link_id = make_paid_link(&setup, 3 * ONE_USDC);
    client(&setup).dispute(&setup.buyer, &link_id);
    client(&setup).resolve_dispute(&setup.admin, &link_id, &false);
    assert_eq!(token_client(&setup).balance(&setup.creator), 3 * ONE_USDC);
    assert_eq!(
        client(&setup).get_link(&link_id).status,
        LinkStatus::Released
    );
}

#[test]
fn test_resolve_dispute_by_non_admin_fails() {
    let setup = setup();
    let link_id = make_paid_link(&setup, ONE_USDC);
    client(&setup).dispute(&setup.buyer, &link_id);
    assert!(client(&setup)
        .try_resolve_dispute(&setup.other, &link_id, &true)
        .is_err());
    assert_eq!(
        client(&setup).get_link(&link_id).status,
        LinkStatus::Disputed
    );
}

#[test]
fn test_dispute_before_pay_fails() {
    let setup = setup();
    let c = client(&setup);
    let link_id = c.create_link(
        &setup.creator,
        &ONE_USDC,
        &String::from_str(&setup.env, "Belum dibayar"),
    );
    assert!(c.try_dispute(&setup.buyer, &link_id).is_err());
}

#[test]
fn test_get_missing_link_fails() {
    let setup = setup();
    assert!(client(&setup).try_get_link(&999).is_err());
}
