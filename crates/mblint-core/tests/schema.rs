//! Writes the JSON Schemas of the board, device and rig files to `web/src/report/`, from which the
//! page's editor offers keys and values. CI fails when the files committed there differ. CI runs
//! the tests here whose names hold `export_schemas`.
#![cfg(feature = "schemars")]

use std::path::Path;

use mblint_core::board::Board;
use mblint_core::device::Device;
use mblint_core::rig::Rig;
use schemars::{JsonSchema, schema_for};

fn export<T: JsonSchema>(name: &str) {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join(format!("../../web/src/report/{name}.schema.json"));
    let json = serde_json::to_string_pretty(&schema_for!(T)).unwrap();
    std::fs::write(&path, format!("{json}\n")).unwrap();
}

#[test]
fn export_schemas() {
    export::<Board>("board");
    export::<Device>("device");
    export::<Rig>("rig");
}

#[test]
fn export_schemas_allow_for_schema_version_only_the_value_the_parser_reads() {
    let rig = |version: &str| {
        format!("schema_version = \"{version}\"\nname = \"x\"\nboard = \"b.toml\"\n")
    };
    for schema in [schema_for!(Board), schema_for!(Device), schema_for!(Rig)] {
        let schema = serde_json::to_value(&schema).unwrap();
        let version = schema["properties"]["schema_version"]["const"]
            .as_str()
            .expect("schema_version has a const");

        assert!(Rig::from_toml(&rig(version)).is_ok(), "{version}");
        assert!(Rig::from_toml(&rig(&format!("{version}0"))).is_err());
    }
}
