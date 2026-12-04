import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import * as fact from '../../lib/fact';
import type { AllFacts } from '../../lib/facts-types';

/*
 * The guide's examples (docs/client-answers.md), put into lib/rules.ts and lib/facts.ts as a person would: in place of the field's value
 * in the file's own text. The result is type-checked as that file and then run.
 */

export const root = join(__dirname, '../..');
const read = (file: string) => readFileSync(join(root, file), 'utf8');
export const files = ['lib/rules.ts', 'lib/facts.ts'] as const;
export type AnswerFile = (typeof files)[number];

export interface Example {
  question: number;
  file: AnswerFile;
  /** Another possible answer, not part of the ordinary set */
  or: boolean;
  code: string;
  /** The field it fills */
  field: string;
}

export const guide = read('docs/client-answers.md');

/** Every code block under a question */
export const examples: Example[] = guide
  .split(/^## (?=\d+\. )/m)
  .slice(1)
  .flatMap((section) =>
    [...section.matchAll(/```(\w*)\n\/\/ (.+)\n([\s\S]*?)\n```/g)].map(([, , head, code]) => {
      const [file, or] = head.split(', ');
      return { question: parseInt(section), file: file as AnswerFile, or: or === 'or', code, field: code.match(/^\w+/)![0] };
    }),
  );

const parse = (text: string) => ts.createSourceFile('x.ts', text, ts.ScriptTarget.Latest, true);

/** The object literal a file's `siteFacts` or `facts` is */
function literal(source: ts.SourceFile): ts.ObjectLiteralExpression {
  for (const statement of source.statements)
    if (ts.isVariableStatement(statement))
      for (const { name, initializer } of statement.declarationList.declarations)
        if (initializer && ts.isObjectLiteralExpression(initializer) && ['siteFacts', 'facts'].includes(name.getText())) return initializer;
  throw new Error('no facts in this file');
}
const properties = (object: ts.ObjectLiteralExpression) =>
  new Map(object.properties.filter(ts.isPropertyAssignment).map((property) => [property.name.getText(), property.initializer]));

/** The file's text with the example's values in it. One written for a flavour is put in for `flavours`. */
export function fill(text: string, example: Example, flavours: readonly string[] = ['lemon']): string {
  const [[field, value]] = properties(literal(parse(`const facts = {\n${example.code}\n};`)));
  const target = properties(literal(parse(text))).get(field);
  if (!target) throw new Error(`${example.file} has no field ${field}`);
  const inner = ts.isObjectLiteralExpression(value) && ts.isObjectLiteralExpression(target) ? properties(value) : undefined;
  if (!inner) return text.slice(0, target.getStart()) + value.getText() + text.slice(target.end);
  const into = properties(target as ts.ObjectLiteralExpression);
  const edits = [...inner].flatMap(([key, part]) =>
    (key === 'lemon' ? flavours : [key]).map((name) => {
      const old = into.get(name);
      if (!old) throw new Error(`${example.file} ${field} has no ${name}`);
      return { start: old.getStart(), end: old.end, text: part.getText() };
    }),
  );
  return edits.sort((a, b) => b.start - a.start).reduce((out, edit) => out.slice(0, edit.start) + edit.text + out.slice(edit.end), text);
}

const config = ts.parseJsonConfigFileContent(ts.readConfigFile(join(root, 'tsconfig.json'), ts.sys.readFile).config, ts.sys, root).options;
const host = ts.createCompilerHost({ ...config, incremental: false });
const parsed = new Map<string, ts.SourceFile | undefined>();

/** What TypeScript says about the file with this text */
export function typeErrors(file: AnswerFile, text: string): string[] {
  const path = join(root, file);
  const program = ts.createProgram([path], { ...config, incremental: false, plugins: [] }, {
    ...host,
    getSourceFile: (name, target) => {
      if (name === path) return ts.createSourceFile(name, text, target, true);
      if (!parsed.has(name)) parsed.set(name, host.getSourceFile(name, target));
      return parsed.get(name);
    },
  });
  const source = program.getSourceFile(path)!;
  return [...program.getSyntacticDiagnostics(source), ...program.getSemanticDiagnostics(source)].map(({ messageText }) =>
    ts.flattenDiagnosticMessageText(messageText, '\n'),
  );
}

/** The file's facts with this text: both files need only lib/fact.ts to run */
export function run(text: string): Partial<AllFacts> {
  const { outputText } = ts.transpileModule(text, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const module_: { siteFacts?: Partial<AllFacts>; facts?: Partial<AllFacts> } = {};
  new Function('exports', 'require', outputText)(module_, (path: string) => {
    if (path !== './fact') throw new Error(`imports ${path}`);
    return fact;
  });
  return (module_.siteFacts ?? module_.facts)!;
}

export const original: Record<AnswerFile, string> = { 'lib/rules.ts': read('lib/rules.ts'), 'lib/facts.ts': read('lib/facts.ts') };
