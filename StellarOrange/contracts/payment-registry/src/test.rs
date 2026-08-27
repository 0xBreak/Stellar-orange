#![cfg(test)]
use super::*;
use soroban_sdk::testutils::Address as _;
use soroban_sdk::Env;

fn setup() -> (Env, PaymentRegistryContractClient<'static>) {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register_contract(None, PaymentRegistryContract);
    let client = PaymentRegistryContractClient::new(&env, &contract_id);
    (env, client)
}

#[test]
fn records_and_reads_receipt() {
    let (env, client) = setup();
    let tracker = Address::generate(&env);

    client.record(&tracker, &7, &1, &5000);

    let receipt = client.get_receipt(&tracker, &7);
    assert_eq!(receipt.payment_id, 7);
    assert_eq!(receipt.status_code, 1);
    assert_eq!(receipt.amount, 5000);
}

#[test]
fn missing_receipt_errors() {
    let (env, client) = setup();
    let tracker = Address::generate(&env);
    let result = client.try_get_receipt(&tracker, &999);
    assert_eq!(result, Err(Ok(RegistryError::ReceiptNotFound)));
}

#[test]
fn total_receipts_counts_across_trackers() {
    let (env, client) = setup();
    let tracker_a = Address::generate(&env);
    let tracker_b = Address::generate(&env);

    client.record(&tracker_a, &1, &1, &100);
    client.record(&tracker_b, &1, &2, &200);

    assert_eq!(client.total_receipts(), 2);
}
