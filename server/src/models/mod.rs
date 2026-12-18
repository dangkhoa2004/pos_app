//! Rows returned by the API and the bodies it accepts. JSON uses camelCase.

mod catalog;
mod common;
mod people;
mod sales;
mod system;

pub use catalog::*;
pub use common::*;
pub use people::*;
pub use sales::*;
pub use system::*;
