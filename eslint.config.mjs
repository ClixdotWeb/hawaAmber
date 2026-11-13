import { dirname } from 'path';
import { fileURLToPath } from 'url';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

export default [
  { ignores: ['.next/**', 'node_modules/**', 'prisma/migrations/**'] },
  ...compat.extends('next/core-web-vitals'),
  {
    rules: {
      // Brand assets are static PNGs with explicit sizes; next/image is used for uploaded photos.
      '@next/next/no-img-element': 'off',
    },
  },
];
