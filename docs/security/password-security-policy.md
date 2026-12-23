# VKR36 — Password Security Policy

- **Algorithm:** Argon2id (`argon2-cffi`, `time_cost=2`, `memory_cost=32768` KiB, `parallelism=2`, `hash_len=32`, `salt_len=16`).
- **Policy:** Minimum 12 characters, maximum 128 characters, Unicode/spaces allowed, no silent truncation, common weak passphrases rejected.
- **Rehashing:** `verify_password()` checks `check_needs_rehash()` and transparently upgrades hashes on login.

