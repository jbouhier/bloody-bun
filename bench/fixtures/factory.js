export default {
  Fragment: "fragment",
  createElement(tag, props, ...children) {
    if (typeof tag === "function") return tag({ ...props, children });
    return { tag, props, children };
  },
};
