# Sourced by the hooks. Git can run hooks from a shell that hasn't loaded nvm
# (VS Code, agents, GUI clients), so load it and the version in .nvmrc.
if ! command -v pnpm >/dev/null 2>&1 && [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  . "$NVM_DIR/nvm.sh"
  nvm use --silent >/dev/null
fi
