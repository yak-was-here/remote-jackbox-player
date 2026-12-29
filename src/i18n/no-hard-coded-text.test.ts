import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { en } from './messages/en'

// Text shown to people belongs in messages/, so it can be translated. These are names, which are not.
const NAMES = new Set(['Remote Jackbox Player', 'Jackbox', 'X', 'GitHub', 'Chrome', 'Firefox', 'Edge'])

const TEXT_ATTRIBUTES = new Set(['aria-label', 'aria-valuetext', 'title', 'placeholder', 'alt', 'label'])
const TEXT_PROPERTIES = new Set([...TEXT_ATTRIBUTES, 'name', 'description'])

const COMPARISONS = new Set([
	ts.SyntaxKind.EqualsEqualsEqualsToken,
	ts.SyntaxKind.ExclamationEqualsEqualsToken,
	ts.SyntaxKind.EqualsEqualsToken,
	ts.SyntaxKind.ExclamationEqualsToken,
])

const propertyName = (name: ts.PropertyName) => (ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : '')

/** Whether a string written here ends up on screen or is read out. */
function isShown(node: ts.Node): boolean {
	for (let child = node, parent = node.parent; parent; child = parent, parent = parent.parent) {
		// What a call is given, such as a message key or class names, is up to the call.
		if (ts.isCallExpression(parent) && child !== parent.expression) return false
		// A value compared with is not one that is shown.
		if (ts.isBinaryExpression(parent) && COMPARISONS.has(parent.operatorToken.kind)) return false
		if (ts.isElementAccessExpression(parent) && child === parent.argumentExpression) return false
		if (ts.isJsxAttribute(parent)) return TEXT_ATTRIBUTES.has(parent.name.getText())
		if (ts.isPropertyAssignment(parent) && child === parent.initializer && TEXT_PROPERTIES.has(propertyName(parent.name))) {
			// A table may hold message keys under names like these.
			return !(ts.isStringLiteral(child) && Object.hasOwn(en, child.text))
		}
		if (ts.isJsxExpression(parent) && (ts.isJsxElement(parent.parent) || ts.isJsxFragment(parent.parent))) return true
	}
	return false
}

function hardCodedText(path: string, source: string): string[] {
	const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
	const found: string[] = []

	function visit(node: ts.Node) {
		// The head stays English: there is one address to index and share.
		if (ts.isPropertyAssignment(node) && propertyName(node.name) === 'head') return
		let text: string | null = null
		if (ts.isJsxText(node)) text = node.text
		else if (ts.isStringLiteralLike(node) && isShown(node)) text = node.text
		else if (ts.isTemplateExpression(node) && isShown(node)) text = [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join(' ')
		text = text?.trim() ?? null
		if (text !== null && /\p{L}/u.test(text) && !NAMES.has(text)) {
			found.push(`${path}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${JSON.stringify(text)}`)
		}
		ts.forEachChild(node, visit)
	}

	visit(file)
	return found
}

const root = process.cwd()

const sources = ['src/components', 'src/routes'].flatMap((directory) =>
	readdirSync(join(root, directory), { recursive: true, encoding: 'utf8' })
		.filter((name) => name.endsWith('.tsx'))
		.map((name) => join(root, directory, name)),
)

describe('the components', () => {
	it('finds text written straight into them', () => {
		const sample = `const a = <p title="Hi">Hello {on ? 'Yes' : t('no.key')} {view === 'split' && <b className="x">{\`of \${n}\`}</b>}</p>
const items = [{ label: 'Menu', icon: 'x' }]`
		expect(hardCodedText('sample.tsx', sample).map((line) => line.slice(line.indexOf(' ') + 1))).toEqual(['"Hi"', '"Hello"', '"Yes"', '"of"', '"Menu"'])
	})

	it('have no text that skips translation', () => {
		expect(sources.length).toBeGreaterThan(20)
		expect(sources.flatMap((path) => hardCodedText(relative(root, path), readFileSync(path, 'utf8')))).toEqual([])
	})
})
