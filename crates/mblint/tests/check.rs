//! `mblint check` evaluates a rig under a data root and reports as `docs/spec/cli.md` specifies.

use std::path::PathBuf;
use std::process::{Command, Output};

use serde_json::Value;

fn data_root() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/data")
}

fn mblint(args: &[&str]) -> Output {
    Command::new(env!("CARGO_BIN_EXE_mblint"))
        .args(args)
        .output()
        .expect("mblint must run")
}

fn check(rig: &str, json: bool) -> Output {
    let data_root = data_root();
    let mut args = vec![
        "check",
        "--data-root",
        data_root.to_str().expect("UTF-8 path"),
        rig,
    ];
    if json {
        args.push("--json");
    }
    mblint(&args)
}

fn stdout(output: &Output) -> String {
    String::from_utf8(output.stdout.clone()).expect("stdout is UTF-8")
}

#[test]
fn rig_with_only_warnings_exits_0_with_its_json_report() {
    let output = check("rigs/warning.toml", true);
    let report: Value = serde_json::from_str(&stdout(&output)).expect("stdout is JSON");

    assert_eq!(output.status.code(), Some(0));
    assert_eq!(report["status"], "warning");
    assert_eq!(report["diagnostics"][0]["code"], "BOTTLENECK");
    assert_eq!(report["links"]["PCIE1"]["lanes"], 4);
}

#[test]
fn rig_with_an_error_exits_1() {
    let output = check("rigs/error.toml", true);
    let report: Value = serde_json::from_str(&stdout(&output)).expect("stdout is JSON");

    assert_eq!(output.status.code(), Some(1));
    assert_eq!(report["status"], "error");
}

#[test]
fn text_report_carries_each_diagnostic_message() {
    let output = check("rigs/warning.toml", false);

    assert_eq!(output.status.code(), Some(0));
    assert!(
        stdout(&output).contains("PCIE1 runs at 63.02 Gbps, below the 252.06 Gbps it requires.")
    );
}

#[test]
fn text_report_carries_its_status() {
    assert!(stdout(&check("rigs/ok.toml", false)).contains("status: ok"));
    assert!(stdout(&check("rigs/warning.toml", false)).contains("status: warning"));
    assert!(stdout(&check("rigs/error.toml", false)).contains("status: error"));
}

#[test]
fn text_report_names_the_passes_that_did_not_run_and_none_when_all_ran() {
    let stopped = stdout(&check("rigs/error.toml", false));
    let ran = stdout(&check("rigs/warning.toml", false));

    for pass in ["lanes", "tunnels", "throughput"] {
        assert!(stopped.contains(pass), "{pass} is missing from:\n{stopped}");
        assert!(!ran.contains(pass), "{pass} is named in:\n{ran}");
    }
}

#[test]
fn text_report_carries_the_link_of_each_rated_device() {
    let text = stdout(&check("rigs/warning.toml", false));

    assert!(
        text.lines()
            .any(|line| ["PCIE1", "Gen4", "x4", "63.02 Gbps"]
                .iter()
                .all(|part| line.contains(part))),
        "no line holds the link of PCIE1 in:\n{text}",
    );
}

#[test]
fn text_report_writes_its_severity_before_each_message() {
    let warned = stdout(&check("rigs/warning.toml", false));
    let failed = stdout(&check("rigs/error.toml", false));

    assert!(
        warned
            .lines()
            .any(|line| line
                == "warning: PCIE1 runs at 63.02 Gbps, below the 252.06 Gbps it requires."),
        "{warned}"
    );
    assert!(
        failed.lines().any(
            |line| line == "error: The device in M2_1 is not made for that category of socket."
        ),
        "{failed}"
    );
}

#[test]
fn text_report_names_only_the_passes_after_the_one_that_found_the_error() {
    let text = stdout(&check("rigs/lanes_error.toml", false));

    assert!(
        text.lines()
            .any(|line| line == "not run: tunnels, throughput"),
        "{text}"
    );
}

#[test]
fn text_report_has_no_line_of_passes_not_run_when_all_ran() {
    let text = stdout(&check("rigs/ok.toml", false));

    assert_eq!(text, "status: ok\n");
}

#[test]
fn text_report_writes_a_link_as_its_generation_then_its_lanes() {
    let text = stdout(&check("rigs/gen3.toml", false));

    assert!(
        text.lines()
            .any(|line| line == "M2_1: PCIe Gen3 x4, 31.51 Gbps"),
        "{text}"
    );
}

#[test]
fn clean_rig_exits_0() {
    let output = check("rigs/ok.toml", false);

    assert_eq!(output.status.code(), Some(0));
}

#[test]
fn unreadable_file_exits_2_naming_it_on_stderr_only() {
    let output = check("rigs/missing_device.toml", true);
    let stderr = String::from_utf8(output.stderr).expect("stderr is UTF-8");

    assert_eq!(output.status.code(), Some(2));
    assert!(stderr.contains("devices/none.toml"), "{stderr}");
    assert!(output.stdout.is_empty());
}

#[test]
fn path_leaving_the_data_root_exits_2_without_reading_it() {
    let output = check("rigs/escaping_device.toml", true);
    let stderr = String::from_utf8(output.stderr).expect("stderr is UTF-8");

    assert_eq!(output.status.code(), Some(2));
    assert!(stderr.contains("../data/devices/card.toml"), "{stderr}");
    assert!(output.stdout.is_empty());
}

#[test]
fn missing_rig_argument_exits_2() {
    assert_eq!(mblint(&["check"]).status.code(), Some(2));
}
