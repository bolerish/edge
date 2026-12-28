// @types/subset-font does not declare `keepFeatures`.
declare module 'subset-font' {
  export default function subsetFont(
    font: Buffer,
    text: string,
    options: {
      targetFormat: 'woff2';
      keepFeatures: readonly string[];
      preserveNameIds: readonly number[];
    },
  ): Promise<Buffer>;
}
