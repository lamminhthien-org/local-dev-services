//! Curated cross-platform service and developer tool catalog.

use crate::models::{CatalogCategory, CatalogItem, OsPlatform, PackageKind};

/// Returns the curated `CatalogItem`s (services + developer tools) tailored for the target OS.
pub fn catalog_for_os(os: OsPlatform) -> Vec<CatalogItem> {
    let (pg_formula, pg_note) = match os {
        OsPlatform::Macos => (
            "postgresql@17",
            "Versioned formula; other PostgreSQL versions can conflict on port 5432 and require separate data directories. On a default Homebrew install, your macOS username is commonly the database role and database name, usually with no password; the postgres database is also available.",
        ),
        OsPlatform::Linux => (
            "postgresql@17",
            "Versioned formula; other PostgreSQL versions can conflict on port 5432 and require separate data directories. On a default Homebrew install, your Linux username is commonly the database role and database name, usually with no password; the postgres database is also available.",
        ),
        OsPlatform::Windows => (
            "postgresql",
            "Scoop PostgreSQL package; other PostgreSQL installs can conflict on port 5432 and require separate data directories. On a default Scoop install, the postgres superuser role and postgres database are commonly created; check pg_hba.conf for local authentication rules.",
        ),
    };

    let mysql_note = match os {
        OsPlatform::Macos | OsPlatform::Linux => {
            "May conflict with MariaDB on port 3306 and shared data directories. On a default Homebrew install, root is commonly available with no password; authentication can vary if the server was initialized differently."
        }
        OsPlatform::Windows => {
            "May conflict with MariaDB on port 3306 and shared data directories. On a default Scoop install, root is commonly initialized locally; authentication can vary if the server was initialized differently."
        }
    };

    let minio_note = match os {
        OsPlatform::Macos | OsPlatform::Linux => {
            "Default API port 9000 can conflict with other local servers. Homebrew marks this formula deprecated, with a scheduled disable date of 2027-02-17; availability may change."
        }
        OsPlatform::Windows => {
            "Default API port 9000 can conflict with other local servers. Note that Homebrew has deprecated its MinIO formula; check Scoop bucket status and current availability."
        }
    };

    let cerbos_note = match os {
        OsPlatform::Macos | OsPlatform::Linux => {
            "Requires trust confirmation to add the persistent cerbos/tap Homebrew tap and install its package. When started, Cerbos listens on ports 3592 (HTTP) and 3593 (gRPC) and may expose endpoints on all network interfaces."
        }
        OsPlatform::Windows => {
            "Requires explicit trust confirmation before installation and startup. When started, Cerbos listens on ports 3592 (HTTP) and 3593 (gRPC) and may expose endpoints on all network interfaces."
        }
    };

    let mut items = vec![
        // ── Services ──────────────────────────────────────────────────────────
        CatalogItem {
            id: "postgresql".to_string(),
            name: "PostgreSQL 17".to_string(),
            description: "Relational database".to_string(),
            formula: pg_formula.to_string(),
            note: Some(pg_note.to_string()),
            category: CatalogCategory::Services,
            kind: PackageKind::Formula,
        },
        CatalogItem {
            id: "mysql".to_string(),
            name: "MySQL".to_string(),
            description: "Relational database".to_string(),
            formula: "mysql".to_string(),
            note: Some(mysql_note.to_string()),
            category: CatalogCategory::Services,
            kind: PackageKind::Formula,
        },
        CatalogItem {
            id: "mariadb".to_string(),
            name: "MariaDB".to_string(),
            description: "Relational database".to_string(),
            formula: "mariadb".to_string(),
            note: Some(
                "May conflict with MySQL on port 3306 and shared data directories.".to_string(),
            ),
            category: CatalogCategory::Services,
            kind: PackageKind::Formula,
        },
        CatalogItem {
            id: "redis".to_string(),
            name: "Redis".to_string(),
            description: "In-memory data store".to_string(),
            formula: "redis".to_string(),
            note: Some("Default port 6379 can conflict with existing servers.".to_string()),
            category: CatalogCategory::Services,
            kind: PackageKind::Formula,
        },
        CatalogItem {
            id: "kafka".to_string(),
            name: "Kafka".to_string(),
            description: "Event streaming platform".to_string(),
            formula: "kafka".to_string(),
            note: Some(
                "Broker configuration and initialization may be required; defaults can conflict with existing brokers."
                    .to_string(),
            ),
            category: CatalogCategory::Services,
            kind: PackageKind::Formula,
        },
        CatalogItem {
            id: "minio".to_string(),
            name: "MinIO".to_string(),
            description: "Object storage server".to_string(),
            formula: "minio".to_string(),
            note: Some(minio_note.to_string()),
            category: CatalogCategory::Services,
            kind: PackageKind::Formula,
        },
        CatalogItem {
            id: "temporal".to_string(),
            name: "Temporal".to_string(),
            description: "Workflow development server and Web UI".to_string(),
            formula: "temporal".to_string(),
            note: Some(
                "Runs an app-session dev server on loopback ports 7233 (server) and 8233 (Web UI) that stops when the app exits; for local development only."
                    .to_string(),
            ),
            category: CatalogCategory::Services,
            kind: PackageKind::Formula,
        },
        CatalogItem {
            id: "cerbos".to_string(),
            name: "Cerbos".to_string(),
            description: "Authorization service".to_string(),
            formula: "cerbos".to_string(),
            note: Some(cerbos_note.to_string()),
            category: CatalogCategory::Services,
            kind: PackageKind::Formula,
        },
        // ── Runtimes & IDEs ───────────────────────────────────────────────────
        CatalogItem {
            id: "nvm".to_string(),
            name: "NVM".to_string(),
            description: "Node Version Manager for switching Node.js versions".to_string(),
            formula: "nvm".to_string(),
            note: Some(match os {
                OsPlatform::Macos | OsPlatform::Linux => {
                    "CLI tool; after installing, add NVM_DIR and the nvm.sh sourcing snippet to your shell profile (~/.zshrc or ~/.bashrc)."
                        .to_string()
                }
                OsPlatform::Windows => {
                    "CLI tool; installs nvm-windows via Scoop for managing multiple Node.js versions."
                        .to_string()
                }
            }),
            category: CatalogCategory::RuntimesAndIdes,
            kind: PackageKind::Formula,
        },
        CatalogItem {
            id: "openjdk".to_string(),
            name: "OpenJDK".to_string(),
            description: "Open-source Java Development Kit".to_string(),
            formula: match os {
                OsPlatform::Macos | OsPlatform::Linux => "openjdk".to_string(),
                OsPlatform::Windows => "java/openjdk".to_string(),
            },
            note: Some(match os {
                OsPlatform::Macos | OsPlatform::Linux => {
                    "Keg-only formula on Homebrew; add the OpenJDK bin directory to PATH or set JAVA_HOME after installing."
                        .to_string()
                }
                OsPlatform::Windows => {
                    "Uses the official Scoop java bucket (added automatically if needed) and configures JAVA_HOME."
                        .to_string()
                }
            }),
            category: CatalogCategory::RuntimesAndIdes,
            kind: PackageKind::Formula,
        },
    ];

    // ── GUI IDEs, DB Clients, API Tools & Desktop Dev Tools (macOS Casks / Windows Scoop) ──
    match os {
        OsPlatform::Macos => {
            items.extend([
                CatalogItem {
                    id: "vscode".to_string(),
                    name: "VS Code".to_string(),
                    description: "Visual Studio Code editor".to_string(),
                    formula: "visual-studio-code".to_string(),
                    note: Some("Installs as a macOS Homebrew cask into /Applications.".to_string()),
                    category: CatalogCategory::RuntimesAndIdes,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "kiro".to_string(),
                    name: "Kiro".to_string(),
                    description: "Agentic AI IDE for spec-driven development".to_string(),
                    formula: "kiro".to_string(),
                    note: Some("Installs as a macOS Homebrew cask into /Applications.".to_string()),
                    category: CatalogCategory::RuntimesAndIdes,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "android-studio".to_string(),
                    name: "Android Studio".to_string(),
                    description: "Official IDE for Android app development".to_string(),
                    formula: "android-studio".to_string(),
                    note: Some(
                        "Large download; installs as a macOS Homebrew cask. Launch once to complete SDK setup."
                            .to_string(),
                    ),
                    category: CatalogCategory::RuntimesAndIdes,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "dbeaver".to_string(),
                    name: "DBeaver Community".to_string(),
                    description: "Universal database browser for SQL & NoSQL databases".to_string(),
                    formula: "dbeaver-community".to_string(),
                    note: Some("Installs as a macOS Homebrew cask.".to_string()),
                    category: CatalogCategory::DbAndApi,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "nosqlbooster".to_string(),
                    name: "NoSQLBooster for MongoDB".to_string(),
                    description: "GUI tool and shell-centric browser for MongoDB".to_string(),
                    formula: "nosqlbooster-for-mongodb".to_string(),
                    note: Some("Installs as a macOS Homebrew cask.".to_string()),
                    category: CatalogCategory::DbAndApi,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "postman-cli".to_string(),
                    name: "Postman CLI".to_string(),
                    description: "Command-line companion for running Postman collections".to_string(),
                    formula: "postman-cli".to_string(),
                    note: Some("CLI tool installed via Homebrew cask.".to_string()),
                    category: CatalogCategory::DbAndApi,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "postman-agent".to_string(),
                    name: "Postman Agent".to_string(),
                    description: "Desktop agent for sending local API requests from Postman web".to_string(),
                    formula: "postman-agent".to_string(),
                    note: Some("Installs as a macOS Homebrew cask.".to_string()),
                    category: CatalogCategory::DbAndApi,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "claude-code".to_string(),
                    name: "Claude Code".to_string(),
                    description: "Anthropic's agentic AI coding CLI".to_string(),
                    formula: "claude-code".to_string(),
                    note: Some("CLI tool; run `claude` in your terminal to sign in.".to_string()),
                    category: CatalogCategory::AiClis,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "codex".to_string(),
                    name: "Codex CLI".to_string(),
                    description: "OpenAI's lightweight AI coding CLI".to_string(),
                    formula: "codex".to_string(),
                    note: Some("CLI tool; run `codex` in your terminal to sign in.".to_string()),
                    category: CatalogCategory::AiClis,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "gemini-cli".to_string(),
                    name: "Gemini CLI".to_string(),
                    description: "Google's open-source AI agent CLI for the terminal".to_string(),
                    formula: "gemini-cli".to_string(),
                    note: Some("CLI tool; run `gemini` in your terminal to sign in.".to_string()),
                    category: CatalogCategory::AiClis,
                    kind: PackageKind::Formula,
                },
                CatalogItem {
                    id: "google-chrome".to_string(),
                    name: "Google Chrome".to_string(),
                    description: "Web browser and DevTools".to_string(),
                    formula: "google-chrome".to_string(),
                    note: Some("Installs as a macOS Homebrew cask.".to_string()),
                    category: CatalogCategory::DevTools,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "aws-vpn-client".to_string(),
                    name: "AWS VPN Client".to_string(),
                    description: "Desktop VPN client for AWS Client VPN endpoints".to_string(),
                    formula: "aws-vpn-client".to_string(),
                    note: Some(
                        "Installs as a macOS Homebrew cask; system installer prompts may appear if required."
                            .to_string(),
                    ),
                    category: CatalogCategory::DevTools,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "reactotron".to_string(),
                    name: "Reactotron".to_string(),
                    description: "Desktop inspector for React and React Native apps".to_string(),
                    formula: "reactotron".to_string(),
                    note: Some("Installs as a macOS Homebrew cask.".to_string()),
                    category: CatalogCategory::DevTools,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "orbstack".to_string(),
                    name: "OrbStack".to_string(),
                    description: "Fast, lightweight Docker containers and Linux machines for macOS".to_string(),
                    formula: "orbstack".to_string(),
                    note: Some("Installs as a macOS Homebrew cask.".to_string()),
                    category: CatalogCategory::DevTools,
                    kind: PackageKind::Cask,
                },
            ]);
        }
        OsPlatform::Linux => {
            items.extend([
                CatalogItem {
                    id: "gemini-cli".to_string(),
                    name: "Gemini CLI".to_string(),
                    description: "Google's open-source AI agent CLI for the terminal".to_string(),
                    formula: "gemini-cli".to_string(),
                    note: Some("CLI tool; run `gemini` in your terminal to sign in.".to_string()),
                    category: CatalogCategory::AiClis,
                    kind: PackageKind::Formula,
                },
                CatalogItem {
                    id: "codex".to_string(),
                    name: "Codex CLI".to_string(),
                    description: "OpenAI's lightweight AI coding CLI".to_string(),
                    formula: "codex".to_string(),
                    note: Some("CLI tool; run `codex` in your terminal to sign in.".to_string()),
                    category: CatalogCategory::AiClis,
                    kind: PackageKind::Formula,
                },
            ]);
        }
        OsPlatform::Windows => {
            items.extend([
                CatalogItem {
                    id: "vscode".to_string(),
                    name: "VS Code".to_string(),
                    description: "Visual Studio Code editor".to_string(),
                    formula: "extras/vscode".to_string(),
                    note: Some("Installs via the Scoop extras bucket (added automatically if needed).".to_string()),
                    category: CatalogCategory::RuntimesAndIdes,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "kiro".to_string(),
                    name: "Kiro".to_string(),
                    description: "Agentic AI IDE for spec-driven development".to_string(),
                    formula: "extras/kiro".to_string(),
                    note: Some("Installs via the Scoop extras bucket (added automatically if needed).".to_string()),
                    category: CatalogCategory::RuntimesAndIdes,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "android-studio".to_string(),
                    name: "Android Studio".to_string(),
                    description: "Official IDE for Android app development".to_string(),
                    formula: "extras/android-studio".to_string(),
                    note: Some("Large download; installs via the Scoop extras bucket.".to_string()),
                    category: CatalogCategory::RuntimesAndIdes,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "dbeaver".to_string(),
                    name: "DBeaver Community".to_string(),
                    description: "Universal database browser for SQL & NoSQL databases".to_string(),
                    formula: "extras/dbeaver".to_string(),
                    note: Some("Installs via the Scoop extras bucket.".to_string()),
                    category: CatalogCategory::DbAndApi,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "nosqlbooster".to_string(),
                    name: "NoSQLBooster for MongoDB".to_string(),
                    description: "GUI tool and shell-centric browser for MongoDB".to_string(),
                    formula: "extras/nosqlbooster".to_string(),
                    note: Some("Installs via the Scoop extras bucket.".to_string()),
                    category: CatalogCategory::DbAndApi,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "postman-cli".to_string(),
                    name: "Postman CLI".to_string(),
                    description: "Command-line companion for running Postman collections".to_string(),
                    formula: "extras/postman-cli".to_string(),
                    note: Some("CLI tool installed via the Scoop extras bucket.".to_string()),
                    category: CatalogCategory::DbAndApi,
                    kind: PackageKind::Formula,
                },
                CatalogItem {
                    id: "postman-agent".to_string(),
                    name: "Postman Agent".to_string(),
                    description: "Desktop agent for sending local API requests from Postman web".to_string(),
                    formula: "extras/postman-agent".to_string(),
                    note: Some("Installs via the Scoop extras bucket.".to_string()),
                    category: CatalogCategory::DbAndApi,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "claude-code".to_string(),
                    name: "Claude Code".to_string(),
                    description: "Anthropic's agentic AI coding CLI".to_string(),
                    formula: "claude-code".to_string(),
                    note: Some("CLI tool; run `claude` in your terminal to sign in.".to_string()),
                    category: CatalogCategory::AiClis,
                    kind: PackageKind::Formula,
                },
                CatalogItem {
                    id: "codex".to_string(),
                    name: "Codex CLI".to_string(),
                    description: "OpenAI's lightweight AI coding CLI".to_string(),
                    formula: "codex".to_string(),
                    note: Some("CLI tool; run `codex` in your terminal to sign in.".to_string()),
                    category: CatalogCategory::AiClis,
                    kind: PackageKind::Formula,
                },
                CatalogItem {
                    id: "gemini-cli".to_string(),
                    name: "Gemini CLI".to_string(),
                    description: "Google's open-source AI agent CLI for the terminal".to_string(),
                    formula: "gemini-cli".to_string(),
                    note: Some("CLI tool; run `gemini` in your terminal to sign in.".to_string()),
                    category: CatalogCategory::AiClis,
                    kind: PackageKind::Formula,
                },
                CatalogItem {
                    id: "google-chrome".to_string(),
                    name: "Google Chrome".to_string(),
                    description: "Web browser and DevTools".to_string(),
                    formula: "extras/googlechrome".to_string(),
                    note: Some("Installs via the Scoop extras bucket.".to_string()),
                    category: CatalogCategory::DevTools,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "aws-vpn-client".to_string(),
                    name: "AWS VPN Client".to_string(),
                    description: "Desktop VPN client for AWS Client VPN endpoints".to_string(),
                    formula: "nonportable/aws-vpn-client-np".to_string(),
                    note: Some("Uses the Scoop nonportable bucket (added automatically if needed).".to_string()),
                    category: CatalogCategory::DevTools,
                    kind: PackageKind::Cask,
                },
                CatalogItem {
                    id: "reactotron".to_string(),
                    name: "Reactotron".to_string(),
                    description: "Desktop inspector for React and React Native apps".to_string(),
                    formula: "extras/reactotron".to_string(),
                    note: Some("Installs via the Scoop extras bucket.".to_string()),
                    category: CatalogCategory::DevTools,
                    kind: PackageKind::Cask,
                },
            ]);
        }
    }

    items
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::core::validation::safe_name;

    #[test]
    fn catalog_contains_all_eight_curated_services_on_every_os() {
        let expected_service_ids = [
            "postgresql",
            "mysql",
            "mariadb",
            "redis",
            "kafka",
            "minio",
            "temporal",
            "cerbos",
        ];

        for os in [OsPlatform::Macos, OsPlatform::Linux, OsPlatform::Windows] {
            let items = catalog_for_os(os);
            let service_ids: Vec<&str> = items
                .iter()
                .filter(|i| i.category == CatalogCategory::Services)
                .map(|i| i.id.as_str())
                .collect();
            assert_eq!(service_ids, expected_service_ids);

            for item in &items {
                assert!(safe_name(&item.formula), "unsafe formula: {}", item.formula);
                assert!(!item.name.is_empty());
                assert!(!item.description.is_empty());
                assert!(item.note.as_deref().is_some_and(|n| !n.is_empty()));
            }
        }
    }

    #[test]
    fn catalog_includes_dev_tools_across_categories() {
        let mac = catalog_for_os(OsPlatform::Macos);
        let mac_ids: Vec<&str> = mac.iter().map(|i| i.id.as_str()).collect();
        for expected in [
            "nvm",
            "openjdk",
            "vscode",
            "kiro",
            "android-studio",
            "dbeaver",
            "nosqlbooster",
            "postman-cli",
            "postman-agent",
            "claude-code",
            "codex",
            "gemini-cli",
            "google-chrome",
            "aws-vpn-client",
            "reactotron",
            "orbstack",
        ] {
            assert!(mac_ids.contains(&expected), "missing {expected} on macOS");
        }
    }

    #[test]
    fn postgresql_formula_differs_between_homebrew_and_scoop() {
        let mac = catalog_for_os(OsPlatform::Macos);
        let linux = catalog_for_os(OsPlatform::Linux);
        let win = catalog_for_os(OsPlatform::Windows);

        assert_eq!(mac[0].formula, "postgresql@17");
        assert_eq!(linux[0].formula, "postgresql@17");
        assert_eq!(win[0].formula, "postgresql");
        assert_eq!(win[0].name, "PostgreSQL 17");
    }

    #[test]
    fn catalog_notes_include_required_ports_and_warnings() {
        let items = catalog_for_os(OsPlatform::Macos);
        let by_id = |id: &str| items.iter().find(|i| i.id == id).unwrap();

        assert!(by_id("postgresql").note.as_ref().unwrap().contains("5432"));
        assert!(by_id("mysql").note.as_ref().unwrap().contains("3306"));
        assert!(by_id("mariadb").note.as_ref().unwrap().contains("3306"));
        assert!(by_id("redis").note.as_ref().unwrap().contains("6379"));
        assert!(by_id("minio").note.as_ref().unwrap().contains("9000"));
        assert!(by_id("minio").note.as_ref().unwrap().contains("deprecated"));
        assert!(by_id("temporal").note.as_ref().unwrap().contains("7233"));
        assert!(by_id("temporal").note.as_ref().unwrap().contains("8233"));
        assert!(by_id("cerbos").note.as_ref().unwrap().contains("3592"));
        assert!(by_id("cerbos").note.as_ref().unwrap().contains("3593"));
    }
}
