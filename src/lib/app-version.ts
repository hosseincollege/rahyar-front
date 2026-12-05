import packageMetadata from '../../package.json';

/** The package version is the canonical Rahyar release version. */
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? packageMetadata.version;

