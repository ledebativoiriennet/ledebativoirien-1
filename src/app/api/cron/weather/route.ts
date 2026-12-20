import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { fetchWeatherData } from "@/lib/weather";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    if (!isCronAuthorized(request)) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const weatherData = await fetchWeatherData();

    // @ts-ignore
    const weather = await prisma.weatherReport.findFirst({
      orderBy: { date: 'desc' }
    });

    if (weather) {
      // @ts-ignore
      await prisma.weatherReport.update({
        where: { id: weather.id },
        data: weatherData
      });
    } else {
      // @ts-ignore
      await prisma.weatherReport.create({
        data: weatherData
      });
    }

    return NextResponse.json({ success: true, data: weatherData });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
