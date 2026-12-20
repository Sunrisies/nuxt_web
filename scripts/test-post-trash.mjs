import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { stripTypeScriptTypes } from "node:module"
import vm from "node:vm"

const source = await readFile("app/pages/admin/posts/index.vue", "utf8")
const setup = source.split('<script setup lang="ts">')[1].split("</script>")[0].replace(/^import .*$/gm, "")
const calls = []
const context = vm.createContext({
  definePageMeta() {}, onMounted() {}, watch() {},
  useRoute: () => ({ query: {} }),
  useRouter: () => ({ replace() {} }),
  useToast: () => ({ add() {} }),
  ref: value => ({ value }),
  reactive: value => value,
  computed: fn => ({ get value() { return fn() } }),
  http: async request => {
    calls.push(request)
    return { data: [], pagination: { limit: 10, total: 0 } }
  }
})
vm.runInContext(stripTypeScriptTypes(setup, { mode: "transform" }), context)
const post = { uuid: "post-id" }
context.confirmDelete(post)
await context.handleDelete()
assert.equal(calls[0].method, "POST")
assert.equal(calls[0].url, "/v1/posts/post-id/trash")
await context.toggleTrash()
assert.equal(calls.at(-1).query.status, 3)
await context.restorePost(post)
assert.equal(calls.at(-2).method, "POST")
assert.equal(calls.at(-2).url, "/v1/posts/post-id/restore")
context.confirmDelete(post)
await context.handleDelete()
assert.equal(calls.at(-2).method, "DELETE")
assert.equal(calls.at(-2).url, "/v1/posts/post-id")
await context.toggleTrash()
assert.equal(calls.at(-1).query.status, undefined)
console.log("Passed: trash, filter, restore as draft, permanent deletion and return to list")
