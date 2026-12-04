# Account switching

Switching the active development account or returning from impersonation must preserve the current route. After the API returns a token, refresh the authenticated profile and user-scoped preferences, then remount the workspace shell for the new user without a hard browser navigation. If profile refresh fails, restore the previous token and report the failure. Keep account permissions enforced by the API.
