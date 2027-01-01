import './meeting-views.css';

/** A few views of one page, of which one shows. */
export function Views<Id extends string>({
  views,
  shown,
  onShow,
}: {
  readonly views: readonly { readonly id: Id; readonly label: string }[];
  readonly shown: Id;
  readonly onShow: (id: Id) => void;
}) {
  return (
    <div className="meeting-views" role="group" aria-label="Xem phần nào">
      {views.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === shown}
          onClick={() => {
            onShow(id);
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
