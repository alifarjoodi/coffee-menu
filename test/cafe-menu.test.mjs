import assert from 'node:assert/strict'
import http from 'node:http'
import { test } from 'node:test'
import { getMenu, invalidateMenu } from '../src/cms/menu.mjs'
import { invalidateSite } from '../src/cms/site.mjs'

test('reads all product pages and applies POS category and item ordering', async (t) => {
  const requests = []
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost')
    requests.push(url)
    res.setHeader('content-type', 'application/json')
    const product = (id, term, order) => ({ id, title: id, terms: [term], menuSourceSystem: 'biza_miz', menuSourceId: id, menuOrder: order, price: 100 })
    let body
    if (url.pathname === '/api/site') body = { status: 'active', defaultLocale: 'fa', store: { currency: 'IRT' } }
    else if (url.pathname === '/api/products') body = url.searchParams.get('page') === '1'
      ? { docs: [product('later', 'b', 0), product('second', 'a', 2)], totalPages: 2 }
      : { docs: [product('first', 'a', 1)], totalPages: 2 }
    else if (url.pathname === '/api/taxonomy-definitions') body = { docs: [{ id: 'cafe', key: 'cafe_menu_category' }] }
    else if (url.pathname === '/api/taxonomy-terms') body = { docs: [{ id: 'a', name: 'A', taxonomy: 'cafe', menuOrder: 1 }, { id: 'b', name: 'B', taxonomy: 'cafe', menuOrder: 2 }] }
    else body = { docs: [] }
    res.end(JSON.stringify(body))
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  process.env.ESHOBE_CMS_URL = `http://127.0.0.1:${server.address().port}`
  process.env.ESHOBE_API_KEY = 'test'
  invalidateSite()
  invalidateMenu()
  const { menu } = await getMenu()
  assert.deepEqual(menu.items.map(item => item.id), ['first', 'second', 'later'])
  assert.equal(requests.filter(url => url.pathname === '/api/products').length, 2)
  assert.equal(requests.find(url => url.pathname === '/api/products').searchParams.get('where[_status][equals]'), 'published')
})
