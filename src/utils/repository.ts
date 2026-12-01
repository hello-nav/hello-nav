export function getRepositoryProvider(
  repository: string,
  providerOverride?: RepositoryProvider,
): RepositoryProvider {
  // Explicit metadata supports self-hosted services whose hostname cannot reveal
  // whether the repository is backed by GitHub, GitLab, or another provider.
  if (providerOverride) return providerOverride

  try {
    const hostname = new URL(repository).hostname.toLowerCase().replace(/^www\./, '')

    if (hostname === 'github.com') return 'github'
    if (hostname === 'gitlab.com') return 'gitlab'
  } catch {
    // Invalid or relative repository URLs use the neutral repository icon.
  }

  return 'generic'
}
