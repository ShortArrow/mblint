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
const SCHEMA_VERSION: &str = "2.0.0";

/// Reads `schema_version`, refusing any value other than [`SCHEMA_VERSION`].
pub(crate) fn schema_version<'de, D>(deserializer: D) -> Result<String, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let version = <String as serde::Deserialize>::deserialize(deserializer)?;
    if version == SCHEMA_VERSION {
        Ok(version)
    } else {
        Err(serde::de::Error::custom(other_version(&version)))
    }
}

/// What a file whose `schema_version` is `found` is told.
fn other_version(found: &str) -> String {
    format!("schema_version is \"{found}\"; mblint reads \"{SCHEMA_VERSION}\"")
}

/// What a file is told for its `schema_version` alone: the message, when `source` is TOML whose
/// `schema_version` is a string other than [`SCHEMA_VERSION`].
#[allow(dead_code)]
pub(crate) fn refused_version(source: &str) -> Option<String> {
    let table: toml::Table = toml::from_str(source).ok()?;
    let found = table.get("schema_version")?.as_str()?;
    (found != SCHEMA_VERSION).then(|| other_version(found))
}

/// The JSON Schema of `schema_version`: the one string [`SCHEMA_VERSION`].
#[cfg(feature = "schemars")]
pub(crate) fn schema_version_schema(_: &mut schemars::SchemaGenerator) -> schemars::Schema {
    schemars::json_schema!({ "type": "string", "const": SCHEMA_VERSION })
}
