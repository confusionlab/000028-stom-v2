"use client";

interface SessionCardProps {
  imageUrl?: string;
  title: string;
  onClick: () => void;
  disabled?: boolean;
}

export function SessionCard({ imageUrl, title, onClick, disabled }: SessionCardProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="w-56 h-48 flex flex-col disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {imageUrl && (
        <div className="w-full h-full overflow-hidden mb-2">
          <img
            src={imageUrl}
            alt={title}
            className="w-full h-full object-cover"
          />
        </div>
      )}
      <div className="flex items-center justify-center">
        <p className="text-black font-base text-sm text-center">
          {title}
        </p>
      </div>
    </button>
  );
}

