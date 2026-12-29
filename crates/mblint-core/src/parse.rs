//! Errors raised when hardware definitions are read.

use std::fmt;

/// A definition that does not conform to the schema.
#[derive(Debug)]
pub struct ParseError(toml::de::Error);

impl ParseError {
    pub(crate) fn from_toml(error: toml::de::Error) -> Self {
        Self(error)
    }
}

impl fmt::Display for ParseError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.0.fmt(f)
    }
}

impl std::error::Error for ParseError {}

/// The schema version mblint reads, as `docs/spec/schema.md` states it.
#[allow(dead_code)]
const SCHEMA_VERSION: &str = "2.0.0";

/// Reads `schema_version`, refusing any value other than [`SCHEMA_VERSION`].
#[allow(dead_code)]
pub(crate) fn schema_version<'de, D>(deserializer: D) -> Result<String, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let version = <String as serde::Deserialize>::deserialize(deserializer)?;
    if version == SCHEMA_VERSION {
        Ok(version)
    } else {
        Err(serde::de::Error::custom(format!(
            "schema_version is \"{version}\"; mblint reads \"{SCHEMA_VERSION}\""
        )))
    }
}
