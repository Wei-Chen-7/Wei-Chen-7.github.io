/** Says when an element comes into view and when it leaves it, until the returned function is called. */
export function watch(el: Element, change: (seen: boolean) => void, margin = "0px"): () => void {
  // After a jump of the page several changes arrive together. The last one is how things are.
  const eye = new IntersectionObserver((news) => change(news[news.length - 1].isIntersecting), { rootMargin: margin });
  eye.observe(el);
  return () => eye.disconnect();
}
