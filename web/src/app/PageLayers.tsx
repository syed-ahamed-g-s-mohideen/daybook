/**
 * The edges of the pages beneath one side.
 * @param props - Component props.
 * @param props.side - Side of the book.
 * @param props.sheets - How many edges show.
 * @param props.isWhole - Whether it lies under a page that is on its own, not under half of a spread.
 * @returns The block, drawn once the pages have a size.
 */
export function PageStack(props: { side: 'left' | 'right'; sheets: number; isWhole?: boolean }) {
    const { side, sheets, isWhole } = props;
    return (
        <div className={`page-stack page-stack-${side} ${isWhole ? 'page-stack-whole' : ''}`} data-sheets={sheets} />
    );
}

/**
 * A page of the closed book with what is under it and the shading across it, as it lies once the book is open.
 * @param props - Component props.
 * @param props.side - Side of the book.
 * @param props.sheets - How many page edges show.
 * @returns The layers that go with the page.
 */
export function ClosedPageLayers(props: { side: 'left' | 'right'; sheets: number }) {
    const { side, sheets } = props;
    return (
        <>
            <div className="page-block" aria-hidden>
                <PageStack side={side} sheets={sheets} isWhole />
            </div>
            <div className={`page-bend page-bend-${side} page-bend-whole`} aria-hidden />
        </>
    );
}
