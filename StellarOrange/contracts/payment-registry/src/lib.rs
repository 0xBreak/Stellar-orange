#![no_std]
// payment-registry: независимый контракт-журнал. payment-tracker вызывает
// его напрямую (inter-contract call) при финализации платежа — это и есть
// демонстрация Advanced-требования "Inter-contract communication".
//
// Дизайн авторизации: `record()` принимает `recorder: Address` и вызывает
// `recorder.require_auth()`. Когда payment-tracker вызывает нас в рамках
// той же транзакции и передаёт `env.current_contract_address()` (свой
// собственный адрес) как `recorder`, Soroban автоматически удовлетворяет
// require_auth для контрактного адреса, инициировавшего этот вызов —
// подделать это извне нельзя, т.к. подпись не нужна, а фрейм вызова
// проверяется хостом. Это стандартный паттерн авторизации contract-to-contract
// в Soroban (в отличие от account-адресов, которым нужна подпись кошелька).
use soroban_sdk::{contract, contracterror, contractimpl, contracttype, Address, Env, Symbol, Vec};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Receipt {
    pub payment_id: u64,
    pub source_contract: Address,
    pub status_code: u32, // 0=Pending 1=Paid 2=Failed — зеркалит PaymentStatus трекера
    pub amount: i128,
    pub recorded_at: u64,
}

#[contracttype]
pub enum DataKey {
    Receipt(u64, Address), // (payment_id, source_contract) — журнал общий на много tracker-ов
    AllIds,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum RegistryError {
    ReceiptNotFound = 1,
}

#[contract]
pub struct PaymentRegistryContract;

#[contractimpl]
impl PaymentRegistryContract {
    /// Записать финализированный статус платежа. Вызывается ДРУГИМ контрактом
    /// (payment-tracker), не напрямую пользователем — `recorder` должен быть
    /// адресом вызывающего контракта.
    pub fn record(
        env: Env,
        recorder: Address,
        payment_id: u64,
        status_code: u32,
        amount: i128,
    ) {
        recorder.require_auth();

        let receipt = Receipt {
            payment_id,
            source_contract: recorder.clone(),
            status_code,
            amount,
            recorded_at: env.ledger().timestamp(),
        };

        let key = DataKey::Receipt(payment_id, recorder.clone());
        env.storage().persistent().set(&key, &receipt);

        let mut all: Vec<(u64, Address)> = env
            .storage()
            .instance()
            .get(&DataKey::AllIds)
            .unwrap_or(Vec::new(&env));
        all.push_back((payment_id, recorder.clone()));
        env.storage().instance().set(&DataKey::AllIds, &all);

        env.events().publish(
            (Symbol::new(&env, "receipt_recorded"), payment_id, recorder),
            status_code,
        );
    }

    /// Прочитать квитанцию по конкретному tracker-контракту + payment_id.
    pub fn get_receipt(
        env: Env,
        source_contract: Address,
        payment_id: u64,
    ) -> Result<Receipt, RegistryError> {
        env.storage()
            .persistent()
            .get(&DataKey::Receipt(payment_id, source_contract))
            .ok_or(RegistryError::ReceiptNotFound)
    }

    /// Общее число записанных квитанций (для дашборда/демо).
    pub fn total_receipts(env: Env) -> u32 {
        let all: Vec<(u64, Address)> = env
            .storage()
            .instance()
            .get(&DataKey::AllIds)
            .unwrap_or(Vec::new(&env));
        all.len()
    }
}

mod test;
