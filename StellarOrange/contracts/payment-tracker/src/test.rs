#![cfg(test)]
use super::*;
use soroban_sdk::testutils::Address as _;
use soroban_sdk::Env;

fn setup() -> (Env, PaymentTrackerContractClient<'static>) {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register_contract(None, PaymentTrackerContract);
    let client = PaymentTrackerContractClient::new(&env, &contract_id);
    (env, client)
}

#[test]
fn create_and_read_payment() {
    let (env, client) = setup();
    let payer = Address::generate(&env);
    let recipient = Address::generate(&env);

    let id = client.create_payment(&payer, &recipient, &1000, &String::from_str(&env, "invoice #1"));
    assert_eq!(id, 0);

    let payment = client.get_payment(&id);
    assert_eq!(payment.amount, 1000);
    assert_eq!(payment.status, PaymentStatus::Pending);
}

#[test]
fn mark_paid_transitions_status() {
    let (env, client) = setup();
    let payer = Address::generate(&env);
    let recipient = Address::generate(&env);
    let id = client.create_payment(&payer, &recipient, &500, &String::from_str(&env, "rent"));

    client.mark_paid(&recipient, &id);
    let payment = client.get_payment(&id);
    assert_eq!(payment.status, PaymentStatus::Paid);
}

#[test]
fn invalid_amount_rejected() {
    let (env, client) = setup();
    let payer = Address::generate(&env);
    let recipient = Address::generate(&env);
    let result = client.try_create_payment(&payer, &recipient, &0, &String::from_str(&env, "x"));
    assert_eq!(result, Err(Ok(TrackerError::InvalidAmount)));
}

#[test]
fn double_finalization_rejected() {
    let (env, client) = setup();
    let payer = Address::generate(&env);
    let recipient = Address::generate(&env);
    let id = client.create_payment(&payer, &recipient, &500, &String::from_str(&env, "x"));
    client.mark_paid(&recipient, &id);
    let result = client.try_mark_failed(&payer, &id);
    assert_eq!(result, Err(Ok(TrackerError::AlreadyFinalized)));
}

#[test]
fn list_payment_ids_indexes_both_sides() {
    let (env, client) = setup();
    let payer = Address::generate(&env);
    let recipient = Address::generate(&env);
    let id = client.create_payment(&payer, &recipient, &500, &String::from_str(&env, "x"));

    let payer_ids = client.list_payment_ids(&payer);
    let recipient_ids = client.list_payment_ids(&recipient);
    assert_eq!(payer_ids.get(0), Some(id));
    assert_eq!(recipient_ids.get(0), Some(id));
}

#[test]
fn without_initialize_finalization_still_works() {
    // Registry не привязан — mark_paid не должен падать, просто не пишет квитанцию.
    let (env, client) = setup();
    let payer = Address::generate(&env);
    let recipient = Address::generate(&env);
    let id = client.create_payment(&payer, &recipient, &500, &String::from_str(&env, "x"));
    client.mark_paid(&recipient, &id);
    assert_eq!(client.get_payment(&id).status, PaymentStatus::Paid);
}

#[test]
fn initialize_wires_up_cross_contract_receipt() {
    // Ключевой тест inter-contract communication: mark_paid на трекере
    // должен реально дойти до payment-registry и записать там квитанцию.
    use payment_registry::{PaymentRegistryContract, PaymentRegistryContractClient};

    let (env, tracker) = setup();
    let registry_id = env.register_contract(None, PaymentRegistryContract);
    let registry = PaymentRegistryContractClient::new(&env, &registry_id);

    tracker.initialize(&registry_id);

    let payer = Address::generate(&env);
    let recipient = Address::generate(&env);
    let id = tracker.create_payment(&payer, &recipient, &750, &String::from_str(&env, "x"));
    tracker.mark_paid(&recipient, &id);

    let receipt = registry.get_receipt(&tracker.address, &id);
    assert_eq!(receipt.payment_id, id);
    assert_eq!(receipt.status_code, 1); // Paid
    assert_eq!(receipt.amount, 750);
}
