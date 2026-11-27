import { ImageResponse } from "next/og";

export const GET = (request: Request) => {
  const title = new URL(request.url).searchParams.get("title") || "Stefan Garofalo";

  return new ImageResponse(
    <div tw="flex flex-col w-full h-full items-center justify-center bg-white">
      <div tw="flex flex-col md:flex-row w-full py-12 px-4 md:items-center justify-between p-8">
        <h2 tw="flex flex-col text-4xl font-bold tracking-tight text-left">{title}</h2>
      </div>
    </div>,
    { height: 630, width: 1200 },
  );
};
