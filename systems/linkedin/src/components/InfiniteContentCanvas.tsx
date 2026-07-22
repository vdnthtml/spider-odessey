import {
  BarChart3, CircleDot, Database, FileText, Focus, Hand, Link2, Maximize2,
  Minus, Move, Network, Plus, Sparkles,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react'
import type { KnowledgeGraphEdge, KnowledgeGraphNode, KnowledgeGraphNodeKind } from '../domain/contentGraph'
import { formatNumber } from './ui'

type Point = { x: number; y: number }
type Viewport = Point & { scale: number }
type CanvasLayout = 'lineage' | 'memory'

const nodeWidth: Record<KnowledgeGraphNodeKind, number> = { reference: 220, pattern: 240, post: 230, result: 205, memory: 220 }
const nodeIcon = { reference: Link2, pattern: Sparkles, post: FileText, result: BarChart3, memory: Database }
const nodeHeight = 104

const spread = (count: number, gap = 142) => (index: number) => (index - (count - 1) / 2) * gap

function lineageLayout(nodes: KnowledgeGraphNode[]): Record<string, Point> {
  const columns: Record<KnowledgeGraphNodeKind, { x: number; centerY: number }> = {
    reference: { x: 140, centerY: 660 }, pattern: { x: 500, centerY: 660 }, post: { x: 870, centerY: 660 },
    result: { x: 1220, centerY: 590 }, memory: { x: 1540, centerY: 820 },
  }
  const positions: Record<string, Point> = {}
  ;(['reference', 'pattern', 'post', 'result', 'memory'] as const).forEach((kind) => {
    const group = nodes.filter((node) => node.kind === kind)
    const yOffset = spread(group.length, kind === 'memory' ? 0 : 142)
    group.forEach((node, index) => { positions[node.id] = { x: columns[kind].x, y: columns[kind].centerY + yOffset(index) } })
  })
  return positions
}

function memoryLayout(nodes: KnowledgeGraphNode[], edges: KnowledgeGraphEdge[]): Record<string, Point> {
  const positions: Record<string, Point> = {}
  const memory = nodes.find((node) => node.kind === 'memory')
  const patterns = nodes.filter((node) => node.kind === 'pattern')
  const center = { x: 960, y: 700 }
  if (memory) positions[memory.id] = center
  const linkedPattern = (nodeId: string) => {
    const direct = edges.find((edge) => edge.source === nodeId && edge.target.startsWith('pattern:'))?.target
      ?? edges.find((edge) => edge.target === nodeId && edge.source.startsWith('pattern:'))?.source
    if (direct) return direct
    const post = edges.find((edge) => edge.target === nodeId && edge.source.startsWith('post:'))?.source
    return post ? edges.find((edge) => edge.target === post && edge.source.startsWith('pattern:'))?.source : undefined
  }
  patterns.forEach((pattern, index) => {
    const angle = -Math.PI / 2 + (Math.PI * 2 * index) / Math.max(patterns.length, 1)
    positions[pattern.id] = { x: center.x + Math.cos(angle) * 365, y: center.y + Math.sin(angle) * 300 }
  })
  const satellites = nodes.filter((node) => node.kind !== 'memory' && node.kind !== 'pattern')
  const grouped = new Map<string, KnowledgeGraphNode[]>()
  satellites.forEach((node) => {
    const key = linkedPattern(node.id) ?? patterns[0]?.id ?? 'unlinked'
    grouped.set(key, [...(grouped.get(key) ?? []), node])
  })
  grouped.forEach((group, patternId) => {
    const anchor = positions[patternId] ?? { x: center.x, y: center.y + 560 }
    const baseAngle = Math.atan2(anchor.y - center.y, anchor.x - center.x)
    group.forEach((node, index) => {
      const ring = 220 + Math.floor(index / 4) * 132
      const offset = (index % 4 - 1.5) * .25
      positions[node.id] = { x: anchor.x + Math.cos(baseAngle + offset) * ring, y: anchor.y + Math.sin(baseAngle + offset) * ring }
    })
  })
  return positions
}

const boundsFor = (positions: Record<string, Point>, nodes: KnowledgeGraphNode[]) => {
  const placed = nodes.flatMap((node) => positions[node.id] ? [{ node, point: positions[node.id] }] : [])
  if (!placed.length) return { minX: 0, minY: 0, maxX: 1, maxY: 1, width: 1, height: 1 }
  const minX = Math.min(...placed.map(({ point }) => point.x)) - 120
  const minY = Math.min(...placed.map(({ point }) => point.y)) - 120
  const maxX = Math.max(...placed.map(({ node, point }) => point.x + nodeWidth[node.kind])) + 120
  const maxY = Math.max(...placed.map(({ point }) => point.y + nodeHeight)) + 120
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY }
}

export function InfiniteContentCanvas({
  nodes, edges, selectedNodeId, connectedIds, visibleNodeIds, onSelect,
}: {
  nodes: KnowledgeGraphNode[]
  edges: KnowledgeGraphEdge[]
  selectedNodeId: string
  connectedIds: Set<string>
  visibleNodeIds: Set<string>
  onSelect: (id: string) => void
}) {
  const stageRef = useRef<HTMLDivElement>(null)
  const pointer = useRef<{ id: number; mode: 'pan' | 'node'; start: Point; origin: Point; nodeId?: string; moved: boolean } | null>(null)
  const [layout, setLayout] = useState<CanvasLayout>('lineage')
  const basePositions = useMemo(() => layout === 'lineage' ? lineageLayout(nodes) : memoryLayout(nodes, edges), [edges, layout, nodes])
  const [positions, setPositions] = useState<Record<string, Point>>(basePositions)
  const [viewport, setViewport] = useState<Viewport>({ x: 30, y: 30, scale: .72 })
  const [dragging, setDragging] = useState(false)

  const bounds = useMemo(() => boundsFor(positions, nodes), [nodes, positions])
  const fit = useCallback(() => {
    const stage = stageRef.current
    if (!stage) return
    const scale = Math.min(.95, Math.max(.28, Math.min((stage.clientWidth - 96) / bounds.width, (stage.clientHeight - 96) / bounds.height)))
    setViewport({ x: (stage.clientWidth - bounds.width * scale) / 2 - bounds.minX * scale, y: (stage.clientHeight - bounds.height * scale) / 2 - bounds.minY * scale, scale })
  }, [bounds])

  const openReadable = useCallback(() => {
    const stage = stageRef.current
    const point = positions[selectedNodeId]
    const node = nodes.find((candidate) => candidate.id === selectedNodeId)
    if (!stage || !point) return fit()
    const fitScale = Math.min(.95, Math.min((stage.clientWidth - 96) / bounds.width, (stage.clientHeight - 96) / bounds.height))
    const scale = Math.max(nodes.length <= 16 ? .78 : .5, fitScale)
    setViewport({
      x: stage.clientWidth / 2 - (point.x + nodeWidth[node?.kind ?? 'reference'] / 2) * scale,
      y: stage.clientHeight / 2 - (point.y + nodeHeight / 2) * scale,
      scale,
    })
  }, [bounds, fit, nodes, positions, selectedNodeId])

  const focusSelected = useCallback(() => {
    const stage = stageRef.current
    const point = positions[selectedNodeId]
    if (!stage || !point) return
    setViewport((current) => ({ ...current, x: stage.clientWidth / 2 - (point.x + nodeWidth[nodes.find((node) => node.id === selectedNodeId)?.kind ?? 'reference'] / 2) * current.scale, y: stage.clientHeight / 2 - (point.y + nodeHeight / 2) * current.scale }))
  }, [nodes, positions, selectedNodeId])

  useEffect(() => {
    setPositions(basePositions)
  }, [basePositions])

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => openReadable())
    return () => window.cancelAnimationFrame(frame)
  }, [basePositions, openReadable])

  const zoomAt = (nextScale: number, clientX?: number, clientY?: number) => {
    const stage = stageRef.current
    if (!stage) return
    setViewport((current) => {
      const scale = Math.min(1.7, Math.max(.22, nextScale))
      const rect = stage.getBoundingClientRect()
      const x = (clientX ?? rect.left + rect.width / 2) - rect.left
      const y = (clientY ?? rect.top + rect.height / 2) - rect.top
      const worldX = (x - current.x) / current.scale
      const worldY = (y - current.y) / current.scale
      return { x: x - worldX * scale, y: y - worldY * scale, scale }
    })
  }

  const onWheel = (event: WheelEvent<HTMLDivElement>) => {
    event.preventDefault()
    const factor = Math.exp(-event.deltaY * .0012)
    zoomAt(viewport.scale * factor, event.clientX, event.clientY)
  }

  const beginPan = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || event.target !== event.currentTarget) return
    event.currentTarget.setPointerCapture(event.pointerId)
    pointer.current = { id: event.pointerId, mode: 'pan', start: { x: event.clientX, y: event.clientY }, origin: { x: viewport.x, y: viewport.y }, moved: false }
    setDragging(true)
  }

  const beginNodeDrag = (event: PointerEvent<HTMLButtonElement>, nodeId: string) => {
    if (event.button !== 0) return
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    const origin = positions[nodeId]
    pointer.current = { id: event.pointerId, mode: 'node', nodeId, start: { x: event.clientX, y: event.clientY }, origin, moved: false }
    setDragging(true)
  }

  const movePointer = (event: PointerEvent<HTMLDivElement>) => {
    const active = pointer.current
    if (!active || active.id !== event.pointerId) return
    const dx = event.clientX - active.start.x
    const dy = event.clientY - active.start.y
    if (Math.abs(dx) + Math.abs(dy) > 3) active.moved = true
    if (active.mode === 'pan') setViewport((current) => ({ ...current, x: active.origin.x + dx, y: active.origin.y + dy }))
    else if (active.nodeId) setPositions((current) => ({ ...current, [active.nodeId!]: { x: active.origin.x + dx / viewport.scale, y: active.origin.y + dy / viewport.scale } }))
  }

  const endPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointer.current || pointer.current.id !== event.pointerId) return
    const selected = pointer.current.mode === 'node' && !pointer.current.moved ? pointer.current.nodeId : undefined
    pointer.current = null
    setDragging(false)
    if (selected) onSelect(selected)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const amount = event.shiftKey ? 80 : 34
    if (event.key === 'ArrowLeft') setViewport((current) => ({ ...current, x: current.x + amount }))
    else if (event.key === 'ArrowRight') setViewport((current) => ({ ...current, x: current.x - amount }))
    else if (event.key === 'ArrowUp') setViewport((current) => ({ ...current, y: current.y + amount }))
    else if (event.key === 'ArrowDown') setViewport((current) => ({ ...current, y: current.y - amount }))
    else if (event.key === '+' || event.key === '=') zoomAt(viewport.scale * 1.12)
    else if (event.key === '-') zoomAt(viewport.scale / 1.12)
    else if (event.key === '0') fit()
    else return
    event.preventDefault()
  }

  const miniWidth = 178
  const miniHeight = 112
  const miniScale = Math.min(miniWidth / bounds.width, miniHeight / bounds.height)
  const visibleEdges = edges.filter((edge) => positions[edge.source] && positions[edge.target])

  return <section className={`infinite-canvas ${dragging ? 'is-dragging' : ''}`} aria-label="Infinite content and memory canvas">
    <div className="infinite-canvas-bar">
      <div className="canvas-layout-switch" aria-label="Graph layout">
        <button className={layout === 'lineage' ? 'active' : ''} onClick={() => setLayout('lineage')}><Move size={14} /> Lineage</button>
        <button className={layout === 'memory' ? 'active' : ''} onClick={() => setLayout('memory')}><Network size={14} /> Memory map</button>
      </div>
      <span className="canvas-instruction"><Hand size={14} /> Drag space to pan · wheel to zoom · drag cards to organize</span>
      <div className="infinite-zoom-controls">
        <button aria-label="Zoom out" onClick={() => zoomAt(viewport.scale / 1.14)}><Minus size={15} /></button>
        <span>{Math.round(viewport.scale * 100)}%</span>
        <button aria-label="Zoom in" onClick={() => zoomAt(viewport.scale * 1.14)}><Plus size={15} /></button>
        <button aria-label="Focus selected node" onClick={focusSelected}><Focus size={15} /></button>
        <button aria-label="Fit graph" onClick={fit}><Maximize2 size={15} /></button>
      </div>
    </div>
    <div
      ref={stageRef}
      className="infinite-canvas-stage"
      tabIndex={0}
      onWheel={onWheel}
      onPointerDown={beginPan}
      onPointerMove={movePointer}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onKeyDown={onKeyDown}
      aria-label="Canvas workspace. Use arrow keys to pan, plus and minus to zoom, and zero to fit."
    >
      <div className="infinite-grid" style={{ backgroundPosition: `${viewport.x}px ${viewport.y}px`, backgroundSize: `${28 * viewport.scale}px ${28 * viewport.scale}px` }} />
      <div className="infinite-world" style={{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.scale})` }}>
        <svg className="infinite-edges" width="3000" height="2200" viewBox="0 0 3000 2200" aria-hidden="true">
          {visibleEdges.map((edge) => {
            const from = positions[edge.source]
            const to = positions[edge.target]
            const fromNode = nodes.find((node) => node.id === edge.source)
            const active = connectedIds.has(edge.source) && connectedIds.has(edge.target)
            const visible = visibleNodeIds.has(edge.source) && visibleNodeIds.has(edge.target)
            const x1 = from.x + nodeWidth[fromNode?.kind ?? 'reference']
            const y1 = from.y + nodeHeight / 2
            const x2 = to.x
            const y2 = to.y + nodeHeight / 2
            const bend = Math.max(80, Math.abs(x2 - x1) * .42)
            const direction = Math.sign(x2 - x1) || 1
            return <g key={edge.id} className={`${edge.kind} ${active ? 'active' : ''} ${visible ? '' : 'muted'}`}><path d={`M ${x1} ${y1} C ${x1 + bend * direction} ${y1}, ${x2 - bend * direction} ${y2}, ${x2} ${y2}`} /><text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 8}>{edge.label}</text></g>
          })}
        </svg>
        {nodes.map((node) => {
          const point = positions[node.id]
          if (!point) return null
          const Icon = nodeIcon[node.kind]
          const connected = connectedIds.has(node.id)
          const visible = visibleNodeIds.has(node.id)
          return <button
            key={node.id}
            className={`infinite-node node-${node.kind} ${node.id === selectedNodeId ? 'selected' : ''} ${connected ? 'connected' : ''} ${visible ? '' : 'muted'}`}
            style={{ left: point.x, top: point.y, width: nodeWidth[node.kind] }}
            onPointerDown={(event) => beginNodeDrag(event, node.id)}
            aria-label={`${node.kind}: ${node.label}`}
          >
            <span className="node-icon"><Icon size={15} /></span>
            <span className="node-copy"><small>{node.eyebrow}</small><strong>{node.label}</strong><em>{node.detail}</em></span>
            {node.value !== null && <b>{node.kind === 'memory' ? node.value : formatNumber(node.value)}</b>}
          </button>
        })}
      </div>
      <div className="canvas-orientation" aria-hidden="true"><span>Evidence</span><i /><span>Connection</span><i /><span>Content</span><i /><span>Result</span><i /><span>Memory</span></div>
      <button className="canvas-minimap" aria-label="Recenter graph" onClick={fit}>
        <span>Map</span>
        <svg viewBox={`0 0 ${miniWidth} ${miniHeight}`} aria-hidden="true">
          {visibleEdges.map((edge) => {
            const from = positions[edge.source]
            const to = positions[edge.target]
            return <line key={edge.id} x1={(from.x - bounds.minX) * miniScale} y1={(from.y - bounds.minY) * miniScale} x2={(to.x - bounds.minX) * miniScale} y2={(to.y - bounds.minY) * miniScale} />
          })}
          {nodes.map((node) => { const point = positions[node.id]; return point && <circle key={node.id} className={node.kind} cx={(point.x - bounds.minX) * miniScale} cy={(point.y - bounds.minY) * miniScale} r={node.id === selectedNodeId ? 4 : 2.5} /> })}
        </svg>
      </button>
      <div className="canvas-live-status"><CircleDot size={12} /> {nodes.length} nodes · {visibleEdges.length} connections · local memory</div>
    </div>
  </section>
}
