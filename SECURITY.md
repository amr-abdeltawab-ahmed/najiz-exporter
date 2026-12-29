# Security policy

## Supported versions

| Version | Supported |
|---|---|
| Latest release and the `main` branch | Yes |
| Older versions | No |

## Reporting a vulnerability

Report it privately through GitHub: [open a private report](https://github.com/amr-abdeltawab-ahmed/najiz-exporter/security/advisories/new). Please do not open a public issue, pull request or discussion about it, and do not publish details before a fix is available.

Include the version or commit, the steps to reproduce it, and what an attacker could do. Leave out real personal data, case data, passwords and tokens.

This project has one maintainer. These are targets, not guarantees:

| Step | Target |
|---|---|
| Acknowledge the report | 5 working days |
| First assessment | 10 working days |
| Fix or mitigation for a confirmed high-severity problem | 30 days |

You will be told when a fix is released, and credited if you wish.

## Scope

In scope:

- Case data leaving the user's computer, or being read without a button press.
- A page that can run code in the extension or use its permissions.
- Login tokens or formulas that get through into the exported CSV files.
- Vulnerable dependencies that affect the built extension, and problems in the GitHub workflows.

Out of scope:

- The Najiz platform itself. Report those problems to its operator.
- Attacks that need a compromised browser or computer.
- Fields that are missing or misread because a page uses other wording. Open a normal issue, without real case data.

Test only on your own installation and with your own or invented data. This policy does not authorize testing of anyone else's systems, and it gives no rights beyond the [license](LICENSE).

## Independence

Najiz Exporter is an independent project. It is not affiliated with, endorsed by or supported by Najiz, the Saudi Ministry of Justice or any other government entity.
