/**
 * Locates the installed `dsh-pet` plugin.
 *
 * These features patch another plugin's shipped bundles, so the target is
 * whatever copy is installed — never a fixed path.
 */
import { existsSync } from 'node:fs'
import { delimiter, join } from 'node:path'

/**
 * @returns the package directory, or undefined when dsh-pet is not installed.
 */
export function locatePet() {
  const candidates = [
    process.env.DSH_PET_DIR,
    process.env.DSH_PROFILE_DIR === undefined
      ? undefined
      : join(process.env.DSH_PROFILE_DIR, 'node_modules', 'dsh-pet'),
    ...(process.env.NODE_PATH ?? '').split(delimiter).filter(Boolean).map(path => join(path, 'dsh-pet')),
    ...[process.env.DSH_HOME, process.env.USERPROFILE, process.env.HOME]
      .filter(Boolean)
      .flatMap(root => [join(root, '.dsh', 'profiles', 'desktop', 'node_modules', 'dsh-pet'), join(root, '.official-home', 'profiles', 'desktop', 'node_modules', 'dsh-pet')]),
  ]
  for (const candidate of candidates) {
    if (candidate !== undefined && existsSync(join(candidate, 'package.json'))) return candidate
  }
  return undefined
}
