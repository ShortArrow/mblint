import { expect, test } from "vitest";
import { ranked, spans } from "./ranked";

const BOARDS = ['"boards/gigabyte/z890_aero_g.toml"', '"boards/asrock/z890_steel_legend_wifi.toml"', '"boards/msi/mag_z890_tomahawk_wifi.toml"'].map((label) => ({ label }));
const labels = (typed: string, offers: { label: string }[]) => ranked(offers, typed).map(({ label }) => label);

test("given a quote and a word, when the offers are ranked, then the one holding the word in one piece comes before the one holding its letters apart", () => {
  const apart = { label: '"boards/asrock/x870_taichi_creator.toml"' };

  expect(labels('"aero', [apart, ...BOARDS])).toEqual(['"boards/gigabyte/z890_aero_g.toml"', apart.label]);
});

test("given offers that start with the typed text and that hold it further in, when they are ranked, then those that start with it come first", () => {
  expect(labels('"slot', [{ label: '"pcie_slot"' }, { label: '"slot_cover"' }])).toEqual(['"slot_cover"', '"pcie_slot"']);
});

test("given a typed text in another letter case, when the offers are ranked, then it is found all the same", () => {
  expect(labels('"STEEL', BOARDS)[0]).toBe('"boards/asrock/z890_steel_legend_wifi.toml"');
});

test("given the opening quote alone, when the offers are ranked, then the quoted offers stand in alphabetical order and one without a quote is left out", () => {
  expect(labels('"', [...BOARDS, { label: "board" }])).toEqual(['"boards/asrock/z890_steel_legend_wifi.toml"', '"boards/gigabyte/z890_aero_g.toml"', '"boards/msi/mag_z890_tomahawk_wifi.toml"']);
});

test("given an offer, when the typed letters are looked up in it, then the places to mark are those of the letters", () => {
  expect(spans('"pcie_slot"', '"slot')).toEqual([6, 10]);
  expect(spans('"pcie_slot"', '"ps')).toEqual([1, 2, 6, 7]);
  expect(spans('"pcie_slot"', '"sp')).toBeNull();
});
