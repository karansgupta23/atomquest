export const successResponse = (data: any = {}, message: string = "") => {
  return Response.json({ success: true, data, message }, { status: 200 });
}

export const errorResponse = (error: string, code: string = "BAD_REQUEST", status: number = 400) => {
  return Response.json({ success: false, error, code }, { status });
}
