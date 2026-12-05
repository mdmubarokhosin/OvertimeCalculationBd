/**
 * Shared config types for the app — imported by both the Firebase data layer
 * and the GitHub hosting library (avoids a circular dependency).
 */

/** Keys stored under the Firebase Realtime Database `config` node. */
export interface GithubConfig {
  /** GitHub Personal Access Token with Contents read/write (repo scope). */
  githubToken?: string;
  githubOwner?: string;
  githubRepo?: string;
  /** Default: main */
  githubBranch?: string;
  /** Directory inside the repo where images are stored. Default: uploads */
  githubPath?: string;
}
