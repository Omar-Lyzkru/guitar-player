import * as at from '@coderline/alphatab';

export function load(tex: string) {
  const im = new at.importer.AlphaTexImporter();
  im.initFromString(tex, new at.Settings());
  try { return im.readScore(); } catch (e: any) {
    const c = e.cause ?? e;
    throw new Error([...(c.lexerDiagnostics?.items ?? []), ...(c.parserDiagnostics?.items ?? []), ...(c.semanticDiagnostics?.items ?? [])].map((d: any) => `${d.message} @${d.start?.line}:${d.start?.col}`).join('; ') || e.message);
  }
}
