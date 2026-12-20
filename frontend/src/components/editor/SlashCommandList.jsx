import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  useCallback,
} from 'react';

const SlashCommandList = forwardRef(({ items = [], command, query }, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const optionRefs = useRef([]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [items, query]);

  useEffect(() => {
    optionRefs.current[selectedIndex]?.scrollIntoView?.({ block: 'nearest' });
  }, [selectedIndex]);

  const selectItem = useCallback((index) => {
    const item = items[index];
    if (item) command(item);
  }, [items, command]);

  const upHandler = useCallback(() => {
    if (items.length) setSelectedIndex((current) => (current + items.length - 1) % items.length);
  }, [items.length]);

  const downHandler = useCallback(() => {
    if (items.length) setSelectedIndex((current) => (current + 1) % items.length);
  }, [items.length]);

  const enterHandler = useCallback(() => selectItem(selectedIndex), [selectItem, selectedIndex]);

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        upHandler();
        return true;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        downHandler();
        return true;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        enterHandler();
        return true;
      }
      return false;
    },
  }), [downHandler, enterHandler, upHandler]);

  if (!items.length) {
    return (
      <div className="slash-command-list" role="listbox" aria-label="Insert block">
        <div className="slash-command-list__empty">No blocks found</div>
      </div>
    );
  }

  return (
    <div className="slash-command-list" role="listbox" aria-label="Insert block">
      {items.map((item, index) => (
        <button
          key={item.id}
          ref={(element) => { optionRefs.current[index] = element; }}
          type="button"
          className={`slash-command-list__item ${index === selectedIndex ? 'slash-command-list__item--selected' : ''}`}
          role="option"
          aria-selected={index === selectedIndex}
          onMouseEnter={() => setSelectedIndex(index)}
          onClick={() => selectItem(index)}
        >
          <span className="slash-command-list__copy">
            <span className="slash-command-list__title">{item.title}</span>
            <span className="slash-command-list__description">{item.description}</span>
          </span>
          <span className="slash-command-list__enter" aria-hidden="true">↵</span>
        </button>
      ))}
    </div>
  );
});

SlashCommandList.displayName = 'SlashCommandList';

export default SlashCommandList;
