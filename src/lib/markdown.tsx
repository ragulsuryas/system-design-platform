import { marked } from 'marked'

marked.setOptions({ gfm: true, breaks: false })

export function Markdown({ children }: { children: string }) {
  const html = marked.parse(children) as string
  return <div className="md" dangerouslySetInnerHTML={{ __html: html }} />
}
