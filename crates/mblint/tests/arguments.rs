//! What `mblint` does with its arguments apart from the reports, as `docs/spec/cli.md` specifies: the
//! data root it reads when none is given, and where `lint` says that a board cannot be loaded.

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

#[test]
fn lint_of_an_unreadable_board_exits_2_naming_it_on_stderr_only() {
    let output = mblint_in_the_data_root(&["lint", "boards/test/none.toml", "--json"]);
    let stderr = String::from_utf8(output.stderr).expect("stderr is UTF-8");

    assert_eq!(output.status.code(), Some(2));
    assert!(stderr.contains("boards/test/none.toml"), "{stderr}");
    assert!(output.stdout.is_empty());
}
