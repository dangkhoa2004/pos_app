use crate::error::AppResult;
use crate::models::{AuditAction, AuditLog, AuditQuery, Employee, ListResponse};
use crate::repositories::AuditRepository;
use serde::Serialize;

/// Writes the audit trail. A failed audit write is logged, never shown to the cashier.
#[derive(Clone)]
pub struct AuditService {
    repo: AuditRepository,
}

impl AuditService {
    pub fn new(repo: AuditRepository) -> Self {
        Self { repo }
    }

    pub async fn record<Old: Serialize, New: Serialize>(
        &self,
        actor: Option<&Employee>,
        action: AuditAction,
        table: &str,
        record_id: Option<i32>,
        old: Option<&Old>,
        new: Option<&New>,
    ) {
        let result = self
            .repo
            .insert(
                actor.map(|a| a.id),
                action,
                table,
                record_id,
                old.map(to_json),
                new.map(to_json),
            )
            .await;
        if let Err(e) = result {
            tracing::warn!("could not write audit log for {table}: {e}");
        }
    }

    pub async fn list(&self, query: &AuditQuery) -> AppResult<ListResponse<AuditLog>> {
        self.repo.list(query).await
    }
}

fn to_json<T: Serialize>(value: &T) -> String {
    serde_json::to_string(value).unwrap_or_default()
}

/// Nothing to record on one side of an audit entry.
pub const NONE: Option<&()> = None;
