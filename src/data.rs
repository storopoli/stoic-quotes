//! Module that has functions and structs that handles all the data parsing
//! into stoic quotes.

use rand::{RngExt, rng};
use serde::{Deserialize, Serialize};
use serde_json::{Result, from_str};
use std::sync::LazyLock;

/// A vector of [`QuoteEntry`]s.
static QUOTES: LazyLock<Vec<QuoteEntry>> =
    LazyLock::new(|| read_data().expect("failed to read data"));

/// A quote with text and author.
///
/// # Arguments
///
/// * `text` - A [`String`] that contains the quote text
/// * `author` - A [`String`] that contains the quote author
///
/// # Examples
///
/// ```
/// let quote = QuoteEntry {
///     text: "Hello, world!".to_string(),
///     author: "Anonymous".to_string(),
/// };
/// ```
#[derive(Serialize, Deserialize, Clone, PartialEq, Eq)]
pub struct QuoteEntry {
    pub text: String,
    pub author: String,
}

/// Reads the quotes from the JSON file
/// which is located at `data/quotes.json`
/// and returns a [`Vec`] of [`QuoteEntry`]s.
pub fn read_data() -> Result<Vec<QuoteEntry>> {
    let content = include_str!("../data/quotes.json");
    from_str(content)
}

/// Returns a random [`QuoteEntry`] from the [`Vec`] of [`QuoteEntry`]s: [`QUOTES`].
/// Currently, this function uses [`rand::rng()`] to generate
/// a random number between 0 and the length of [`QUOTES`].
/// Then, it clones the [`QuoteEntry`] at the random index and returns it.
pub fn random_quote() -> QuoteEntry {
    let mut rng = rng();
    let index = rng.random_range(0..QUOTES.len());
    QUOTES[index].clone()
}
