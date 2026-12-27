# mblint — Hardware Probing & Data Confidence

[日本語](prd-probing-confidence.jp.md)

## 1. Background

Maintaining a structured database of motherboards by hand entails substantial research and verification costs.

Combining LLM analysis of public documents with deterministic checks against CPU and chipset specifications may make it possible to produce a useful dataset even for products whose hardware is not owned.

mblint does not make complete accuracy a condition for publishing data. It states the grounds of the data, its research confidence and the conditions it was observed under, and so achieves both coverage and reliability.

## 2. Goals

- Reduce the cost of producing a motherboard dataset.
- Make it possible to maintain data without depending on partnerships with manufacturers or on buying hardware.
- Automate research and data generation using LLMs.
- Keep the grounds and the research confidence of data in a machine-readable form.
- Let users contribute observations of real hardware.
- Make it possible to check a build under suitable conditions even when some of its information is uncertain.

## 3. Design principles

1. A dataset can be produced without owning the hardware.
2. Unknown information is not replaced by a guess presented as settled.
3. Research results are distinguished from observations of real hardware.
4. An LLM's inference and deterministic checks are kept apart.
5. The source of the data and the way it was produced can be traced.
6. Research confidence is given to each fact, not to a dataset as a whole.
7. An observation of real hardware is not generalised without condition into a universal specification of the motherboard.

## 4. Data acquisition architecture

```mermaid
flowchart TD
    A[CPU specification] --> D[Research Pipeline]
    B[Chipset specification] --> D
    C[Public motherboard documents] --> D
    D --> E[LLM-based extraction and inference]
    E --> F[Structured data]
    F --> G[Deterministic constraint checks]
    G --> H[Hardware Database]
    I[User's hardware] --> J[mblint probe]
    J --> K[Observation Dataset]
    K --> L[Comparison and conflict detection]
    H --> L
    L --> M[Dataset with confidence]
    M --> N[mblint-core]
    N --> O[CLI / Web / LLM Agent]
```

### 4.1 Research Pipeline

The process that produces data from public documents.

Sources:

- Official CPU specifications
- Official chipset specifications
- Motherboard product pages
- Motherboard manuals
- Published block diagrams
- BIOS release notes
- Device manufacturers' specifications
- Third-party public documents whose terms of use are met

Steps:

1. Fetch the sources
2. Identify the product and its revision
3. Extract information using an LLM
4. Check it against the CPU and chipset specifications
5. Infer the topology
6. Convert to TOML
7. Validate against the schema
8. Check the logic with mblint
9. Record the sources and the research confidence
10. Publish the dataset

### 4.2 Hardware Probing

The process that collects what can be observed on real hardware.

It is used to supplement and verify the data the Research Pipeline produced, and to find conflicts in it.

Probing is not a required step in producing a dataset.

## 5. Shared platform constraints

CPU and chipset specifications are kept as reusable data.

### CPU definition

- PCIe Root Complex
- PCIe generation
- Lane count
- Bifurcation capability
- Interface to the chipset
- USB controllers
- Integrated devices

### Chipset definition

- Upstream bandwidth
- Downstream PCIe lanes
- PCIe generation
- USB controllers
- SATA controllers
- Port configuration constraints

### Board-specific definition

- Slot configuration
- Physical wiring
- Muxes
- Protocol bridges
- Exclusivity conditions
- Onboard devices
- Conditions that depend on the BIOS

Board-specific information that cannot be derived from the CPU and chipset specifications is supplemented from official documents or from observations of real hardware.

Introducing shared definitions must not limit what the existing graph model can express.

## 6. Data Confidence

### 6.1 Research confidence categories

| Category | Meaning |
|---|---|
| `observed` | Observed on a particular hardware configuration |
| `documented` | Explicitly stated in the manufacturer's official documents |
| `corroborated` | Supported by more than one independent source |
| `inferred` | Logically derived from known specifications and constraints |
| `estimated` | Rests on an estimate, without sufficient grounds |
| `unknown` | The information is insufficient |
| `conflicting` | Sources or observations, two or more, contradict each other |

These are not a simple ranking of reliability. They state the kind of grounds and the state of the research.

For example, an observation of real hardware is not always more correct than the official specification.

### 6.2 Provenance

For each fact, the following is recorded as far as possible.

- URL of the source
- Name of the document
- Version of the document
- Page number or location
- Date and time it was fetched
- How it was extracted
- Grounds of the inference
- How it was verified
- Revision of the product it applies to
- Conditions under which it applies
- Related observations of real hardware

### 6.3 Example representation

The following is a conceptual example. How it joins the existing TOML schema is to be decided separately.

```toml
[[evidence]]
id = "ev-001"
target = "sockets.PCIE1.max_lanes"
status = "documented"

[evidence.source]
type = "manufacturer_manual"
url = "https://example.com/manual.pdf"
page = 24
```

```toml
[[evidence]]
id = "ev-002"
target = "sockets.PCIE1.root"
status = "inferred"
depends_on = ["ev-001", "cpu-spec-001"]
method = "topology_constraint_resolution"
```

A structure that can keep the existing hardware definitions apart from the evidence is preferred.

### 6.4 Numeric confidence

In the future, it should become possible to attach a statistically calibrated confidence.

However, the confidence an LLM reports of itself must not be treated, as it stands, as the probability of being correct.

Numeric confidence is computed from, for example, evaluation against data whose correct answers are known.

## 7. Hardware Probing CLI

### 7.1 Proposed commands

```bash
mblint probe
mblint probe --json
mblint probe --output observation.toml
mblint probe --compare board.toml
```

Collecting, writing out and comparing can each be run.

### 7.2 Supported platforms

| OS | Main sources |
|---|---|
| Linux | sysfs, PCI configuration space, SMBIOS, IOMMU groups |
| Windows | SetupAPI, Configuration Manager API, SMBIOS, WMI/CIM |
| Others | Candidates for future support |

What can be collected is allowed to differ between operating systems.

### 7.3 What is collected

- Motherboard manufacturer and product name
- Motherboard revision
- CPU model
- Chipset
- BIOS version
- PCIe devices
- PCIe topology
- PCIe link capability
- Negotiated link speed and lane count
- IOMMU groups (where available)
- USB controllers
- USB topology
- Thunderbolt and USB4 devices (where available)

### 7.4 Limits of probing

The following cannot always be settled from a single observation of real hardware.

- Physical wiring of unused slots
- Unused PCIe lanes
- Every switching condition of a mux
- Unverified bifurcation configurations
- Behaviour with a different CPU installed
- Behaviour under different BIOS settings
- Behaviour under a different BIOS version
- Effective bandwidth under load

Information that cannot be observed must not be treated as information that does not exist.

### 7.5 Safety

Probing is read-only in principle.

- It does not write to PCI configuration space.
- It does not change BIOS settings.
- It does not reset devices.
- It does not change driver settings.
- It does not ask for administrator rights it does not need.
- It does not communicate with external systems without explicit consent.

## 8. Observation Dataset

Observations of real hardware are stored as data independent of the motherboard definition.

```toml
[observation]
schema_version = 1
board_vendor = "ASRock"
board_model = "Example Board"
bios_version = "1.20"
cpu_model = "Example CPU"
os = "linux"
probe_version = "0.1.0"

[[pci_devices]]
address = "0000:01:00.0"
vendor_id = "10de"
device_id = "1234"
current_link_width = 8
max_link_width = 16
current_link_speed_gtps = 16.0
max_link_speed_gtps = 32.0
```

The configuration, the conditions and the version of the tool at the time of observation are stored, so that the observation can be evaluated again.

The current state of a link is distinguished from the maximum capability of the device or of the path it is connected through.

## 9. Data comparison and conflict detection

The Research Dataset and the Observation Dataset are compared.

Results of the comparison:

| State | Meaning |
|---|---|
| `consistent` | The observation and the definition agree |
| `contradicted` | The observation and the definition contradict each other |
| `additional` | Something absent from the definition was observed |
| `unobservable` | Cannot be confirmed in the current configuration |
| `incomparable` | Cannot be compared because the conditions of observation differ |

When a contradiction is found, existing data must not be overwritten automatically.

The definition is corrected, or a condition of application is added, after the differences in CPU, BIOS, board revision, installed devices and operating mode have been taken into account.

## 10. Reflection in build checks

The result of a build check reflects the verdict and how certain its grounds are.

Verdicts:

- Compatible
- Incompatible
- Conditional
- Indeterminate

Even when some information is uncertain, the parts that can be judged from settled constraints are checked.

For example, when the PCIe lane count is settled and the IOMMU groups are unknown, the PCIe bandwidth is checked and only whether passthrough is possible is left undetermined.

Uncertainty in the data is distinguished from a problem in the actual hardware configuration.

## 11. Data contributed by the community

A way is provided for users to publish observations of their own hardware if they choose to.

Integration with the existing GitHub-based Marketplace is considered.

### Privacy requirements

The following are excluded from published data.

- Serial numbers
- MAC addresses
- SMBIOS UUID
- Host names
- User names
- IP addresses
- Device information that can identify a person

Users can review what was collected before it is published.

The terms for redistributing, modifying and commercially using contributed data are stated.

A contribution from a third party is not adopted without condition as trusted data.

## 12. Quality evaluation

The initial quality target is that at least 90% of the structured data under verification is correct.

Accuracy alone cannot evaluate the quality of the database, so the following measures are used with it.

| Measure | Content |
|---|---|
| Accuracy | Share of verifiable facts that are correct |
| Coverage | Share of the needed information that was obtained |
| Provenance Coverage | Share of the information that has grounds attached |
| Critical Error Rate | Rate of serious wrong verdicts, such as those leading to a wrong purchase |
| False Compatible Rate | Share of incompatible builds judged compatible |
| Conflict Rate | Rate of contradictions between sources |
| Generation Cost | Cost of producing the data for one model |
| Review Cost | Time people spend checking and correcting |

Accuracy and Coverage are reported together, to keep apparent accuracy from being raised by adding Unknowns.

For serious wrong verdicts, a quality standard independent of overall accuracy is set.

## 13. Roadmap

### Phase 1 — Research Confidence

- Data model for provenance
- Classification of research confidence
- Representation of Unknown and Conflicting
- Reflection in build check results

### Phase 2 — Automated Research

- Shared CPU and chipset definitions
- LLM analysis of public documents
- Automatic TOML generation
- Deterministic constraint checks
- Evaluation of generation cost and accuracy

### Phase 3 — Linux Probing

- Implementation of `mblint probe`
- Collection of the PCIe topology
- Collection of SMBIOS information
- Collection of IOMMU groups
- Output of the Observation Dataset

### Phase 4 — Windows Probing

- Collection backend for Windows
- One observation data format across operating systems
- Explicit marking of items that cannot be collected

### Phase 5 — Community Integration

- Publishing of real-hardware observations
- Integration with the Marketplace
- Data comparison and conflict detection
- Continuous data updates

## 14. Future business development

The data generation base of mblint is developed into a mechanism that does not depend on a particular field of hardware.

Potential revenue sources:

- Datasets by use
- Verified datasets
- A data API for companies
- A continuous data update service
- Referrals to PC parts retailers

Sharing the mechanisms for data generation, evidence management, constraint checking, real-hardware observation and incremental updates makes it possible to expand into other specialist database businesses.

However, monetisation features must not become a required dependency of mblint-core.

## 15. Non-goals

- Buying and physically verifying every motherboard
- Guaranteeing that all data is complete
- Adopting an LLM's estimates without condition
- Compulsory telemetry collection
- Reconstructing the complete board wiring from real-hardware observation alone
- Data maintenance that presupposes partnerships with manufacturers
