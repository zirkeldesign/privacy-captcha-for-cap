#!/usr/bin/env bash
#
# Installs Subversion on a CI runner, and survives a flaky package source.
#
# The deploy to WordPress.org needs svn, and the runner image does not ship it.
# A plain `apt-get update && apt-get install` failed twice in four days: once a
# runner fetched no Ubuntu package index at all, once a preconfigured
# third-party source answered 403, which makes `apt-get update` exit non-zero
# although every other index was refreshed.
#
# Usage: bin/install-svn.sh
set -uo pipefail

if command -v svn >/dev/null; then
    exit 0
fi

attempts=3

for attempt in $(seq 1 "$attempts"); do
    # Not fatal on purpose: one broken source must not stop the install when
    # the index that actually holds subversion was refreshed.
    sudo apt-get update -qq || echo "::warning::apt-get update reported an error (attempt ${attempt}/${attempts}); trying the install anyway."

    if sudo apt-get install -y -qq subversion && command -v svn >/dev/null; then
        exit 0
    fi

    if [ "$attempt" -lt "$attempts" ]; then
        wait=$((attempt * ${INSTALL_SVN_BACKOFF:-20}))
        echo "::warning::Subversion could not be installed (attempt ${attempt}/${attempts}); retrying in ${wait}s."
        sleep "$wait"
    fi
done

echo "::error::Subversion could not be installed after ${attempts} attempts."
exit 1
