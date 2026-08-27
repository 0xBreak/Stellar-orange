#![no_std]
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, Address, Env, IntoVal, String, Symbol,
    Vec,
};

/// Статус платежа в его жизненном цикле.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum PaymentStatus {
    Pending,
    Paid,
    Failed,
}

/// Единица данных о платеже.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Payment {
    pub id: u64,
    pub payer: Address,
    pub recipient: Address,
    pub amount: i128,
    pub memo: String,
    pub status: PaymentStatus,
    pub created_at: u64,
}

#[contracttype]
pub enum DataKey {
    Payment(u64),
    NextId,
    // индекс всех payment_id, где address участвует как payer или recipient
    ByAddress(Address),
    // адрес payment-registry контракта — inter-contract communication
    RegistryId,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum TrackerError {
    PaymentNotFound = 1,
    NotAuthorized = 2,
    InvalidAmount = 3,
    AlreadyFinalized = 4,
}

// --- События (для real-time синхронизации на фронтенде через getEvents / getTransactions) ---
// В soroban-sdk 21.x нет макроса #[contractevent], события публикуются вручную:
// topics (до 4, индексируемые) + data (произвольный payload).

#[contract]
pub struct PaymentTrackerContract;

#[contractimpl]
impl PaymentTrackerContract {
    /// Привязать payment-registry контракт для аудит-лога. Вызывается один
    /// раз после деплоя обоих контрактов. Необязателен — без вызова трекер
    /// продолжает работать, просто не пишет квитанции в registry.
    pub fn initialize(env: Env, registry_id: Address) {
        env.storage()
            .instance()
            .set(&DataKey::RegistryId, &registry_id);
    }

    /// Создать новый платёжный запрос. Требует авторизации плательщика.
    pub fn create_payment(
        env: Env,
        payer: Address,
        recipient: Address,
        amount: i128,
        memo: String,
    ) -> Result<u64, TrackerError> {
        payer.require_auth();

        if amount <= 0 {
            return Err(TrackerError::InvalidAmount);
        }

        let next_id: u64 = env
            .storage()
            .instance()
            .get(&DataKey::NextId)
            .unwrap_or(0);

        let payment = Payment {
            id: next_id,
            payer: payer.clone(),
            recipient: recipient.clone(),
            amount,
            memo,
            status: PaymentStatus::Pending,
            created_at: env.ledger().timestamp(),
        };

        env.storage()
            .persistent()
            .set(&DataKey::Payment(next_id), &payment);
        env.storage()
            .instance()
            .set(&DataKey::NextId, &(next_id + 1));

        Self::index_for_address(&env, &payer, next_id);
        Self::index_for_address(&env, &recipient, next_id);

        // topics: ("payment_created", payment_id, payer) -> data: (recipient, amount)
        env.events().publish(
            (Symbol::new(&env, "pmt_created"), next_id, payer),
            (recipient, amount),
        );

        Ok(next_id)
    }

    /// Пометить платёж оплаченным. Вызывается получателем (подтверждение получения)
    /// либо плательщиком (подтверждение отправки off-chain/через отдельный transfer).
    pub fn mark_paid(env: Env, caller: Address, payment_id: u64) -> Result<(), TrackerError> {
        caller.require_auth();
        Self::transition(env, caller, payment_id, PaymentStatus::Paid)
    }

    /// Пометить платёж проваленным (например, недостаточно средств у плательщика).
    pub fn mark_failed(env: Env, caller: Address, payment_id: u64) -> Result<(), TrackerError> {
        caller.require_auth();
        Self::transition(env, caller, payment_id, PaymentStatus::Failed)
    }

    /// Прочитать один платёж по id.
    pub fn get_payment(env: Env, payment_id: u64) -> Result<Payment, TrackerError> {
        env.storage()
            .persistent()
            .get(&DataKey::Payment(payment_id))
            .ok_or(TrackerError::PaymentNotFound)
    }

    /// Список id всех платежей, где адрес — плательщик или получатель.
    pub fn list_payment_ids(env: Env, address: Address) -> Vec<u64> {
        env.storage()
            .persistent()
            .get(&DataKey::ByAddress(address))
            .unwrap_or(Vec::new(&env))
    }

    // --- внутренние helpers ---

    fn transition(
        env: Env,
        caller: Address,
        payment_id: u64,
        new_status: PaymentStatus,
    ) -> Result<(), TrackerError> {
        let mut payment: Payment = env
            .storage()
            .persistent()
            .get(&DataKey::Payment(payment_id))
            .ok_or(TrackerError::PaymentNotFound)?;

        if payment.status != PaymentStatus::Pending {
            return Err(TrackerError::AlreadyFinalized);
        }
        if caller != payment.payer && caller != payment.recipient {
            return Err(TrackerError::NotAuthorized);
        }

        payment.status = new_status.clone();
        env.storage()
            .persistent()
            .set(&DataKey::Payment(payment_id), &payment);

        // topics: ("status_changed", payment_id) -> data: new_status
        env.events().publish(
            (Symbol::new(&env, "pmt_status"), payment_id),
            new_status.clone(),
        );

        // --- Inter-contract call: пишем неизменяемую квитанцию в payment-registry,
        // если он привязан через initialize(). Тип аргументов — только примитивы
        // (Address/u64/u32/i128), а не наш enum, т.к. у registry свой собственный
        // тип и он не обязан знать о PaymentStatus трекера.
        if let Some(registry_id) = env
            .storage()
            .instance()
            .get::<_, Address>(&DataKey::RegistryId)
        {
            let status_code: u32 = match new_status {
                PaymentStatus::Pending => 0,
                PaymentStatus::Paid => 1,
                PaymentStatus::Failed => 2,
            };
            let _: () = env.invoke_contract(
                &registry_id,
                &Symbol::new(&env, "record"),
                soroban_sdk::vec![
                    &env,
                    env.current_contract_address().into_val(&env),
                    payment_id.into_val(&env),
                    status_code.into_val(&env),
                    payment.amount.into_val(&env),
                ],
            );
        }

        Ok(())
    }

    fn index_for_address(env: &Env, address: &Address, payment_id: u64) {
        let key = DataKey::ByAddress(address.clone());
        let mut ids: Vec<u64> = env.storage().persistent().get(&key).unwrap_or(Vec::new(env));
        ids.push_back(payment_id);
        env.storage().persistent().set(&key, &ids);
    }
}

mod test;
