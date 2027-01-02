//! `check` and `lint` read the current directory when no data root is given, as `docs/spec/cli.md` specifies.

use std::path::PathBuf;
use std::process::{Command, Output};

fn data_root() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/data")
}

fn mblint_in_the_data_root(args: &[&str]) -> Output {
    Command::new(env!("CARGO_BIN_EXE_mblint"))
        .args(args)
        .current_dir(data_root())
        .output()
        .expect("mblint must run")
}

#[test]
fn check_reads_the_current_directory_when_no_data_root_is_given() {
    let output = mblint_in_the_data_root(&["check", "rigs/ok.toml"]);

    assert_eq!(output.status.code(), Some(0));
}

#[test]
fn lint_reads_the_current_directory_when_no_data_root_is_given() {
    let output = mblint_in_the_data_root(&["lint", "boards/test/board.toml"]);

    assert_eq!(output.status.code(), Some(0));
}
