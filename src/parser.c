#include <tree_sitter/api.h>
#include <stdlib.h>
#include <string.h>

extern const TSLanguage *tree_sitter_typescript(void);
extern const TSLanguage *tree_sitter_tsx(void);

// The Blood transform consumes a preorder array. 'next' skips a subtree.
// No JS executes while a tree is in use. One parser per CLI process.
typedef struct {
    const char *kind;
    uint32_t start, end, next, parent;
} Node;
static Node *nodes;
static uint32_t capacity;
static TSParser *parser;

uint32_t bb_parse(const char *source, size_t size, uint8_t jsx) {
    if (size > UINT32_MAX) return 0;
    if (!parser) parser = ts_parser_new();
    if (!ts_parser_set_language(parser, jsx ? tree_sitter_tsx() : tree_sitter_typescript())) return 0;
    TSTree *tree = ts_parser_parse_string(parser, NULL, source, size);
    if (!tree) return 0;
    TSNode root = ts_tree_root_node(tree);
    if (ts_node_has_error(root)) { ts_tree_delete(tree); return 0; }
    TSTreeCursor cur = ts_tree_cursor_new(root);
    uint32_t parent = 0, count = 0;
    for (;;) {
        TSNode node = ts_tree_cursor_current_node(&cur);
        if (count == capacity) {
            capacity = capacity ? capacity * 2 : 256;
            nodes = realloc(nodes, capacity * sizeof(Node));
            if (!nodes) abort();
        }
        uint32_t id = count++;
        nodes[id] = (Node){ts_node_type(node),ts_node_start_byte(node),ts_node_end_byte(node),0,parent};
        if (ts_tree_cursor_goto_first_child(&cur)) { parent = id; continue; }
        for (;;) {
            nodes[id].next = count;
            if (ts_tree_cursor_goto_next_sibling(&cur)) break;
            if (!ts_tree_cursor_goto_parent(&cur)) goto done;
            id = parent;
            parent = nodes[id].parent;
        }
    }
done:
    ts_tree_cursor_delete(&cur);
    ts_tree_delete(tree);
    return count;
}

uint64_t bb_start(uint32_t id) { return nodes[id].start; }
uint64_t bb_end(uint32_t id) { return nodes[id].end; }
uint32_t bb_next(uint32_t id) { return nodes[id].next; }
uint32_t bb_parent(uint32_t id) { return nodes[id].parent; }
uint8_t bb_is(uint32_t id, const char *kind) { return !strcmp(nodes[id].kind, kind); }
