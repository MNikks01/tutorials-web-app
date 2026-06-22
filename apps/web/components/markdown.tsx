import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeSlug from 'rehype-slug'
import rehypeHighlight from 'rehype-highlight'
import { CodeBlock } from './code-block'

/**
 * Renders markdown/MDX body content as a server component. GFM tables/lists, heading anchors
 * (rehype-slug — ids match the TOC from @docshub/content), and syntax highlighting.
 * Note: custom MDX components (<Callout>, <Tabs>) land in a later Phase-2 iteration.
 */
export function MarkdownContent({ source }: { source: string }) {
  return (
    <div className="prose-docs">
      <Markdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSlug, rehypeHighlight]}
        components={{
          pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
          // Wrap tables so they scroll horizontally on small screens instead of overflowing.
          table: ({ children }) => (
            <div className="table-wrap">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {source}
      </Markdown>
    </div>
  )
}
