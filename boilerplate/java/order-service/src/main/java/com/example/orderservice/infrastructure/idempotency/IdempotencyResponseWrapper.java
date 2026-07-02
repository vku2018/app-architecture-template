package com.example.orderservice.infrastructure.idempotency;

import jakarta.servlet.ServletOutputStream;
import jakarta.servlet.WriteListener;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpServletResponseWrapper;

import java.io.ByteArrayOutputStream;
import java.io.IOException;

/**
 * Wrapper for caching response body for idempotency storage.
 */
public class IdempotencyResponseWrapper extends HttpServletResponseWrapper {

    private final ByteArrayOutputStream cachedBody;
    private final ServletOutputStream outputStream;

    public IdempotencyResponseWrapper(HttpServletResponse response) {
        super(response);
        this.cachedBody = new ByteArrayOutputStream();
        this.outputStream = new ServletOutputStream() {
            @Override
            public boolean isReady() {
                return true;
            }

            @Override
            public void setWriteListener(WriteListener listener) {
                throw new UnsupportedOperationException();
            }

            @Override
            public void write(int b) throws IOException {
                cachedBody.write(b);
                response.getOutputStream().write(b);
            }

            @Override
            public void write(byte[] b, int off, int len) throws IOException {
                cachedBody.write(b, off, len);
                response.getOutputStream().write(b, off, len);
            }

            @Override
            public void flush() throws IOException {
                cachedBody.flush();
                response.getOutputStream().flush();
            }

            @Override
            public void close() throws IOException {
                cachedBody.close();
                response.getOutputStream().close();
            }
        };
    }

    @Override
    public ServletOutputStream getOutputStream() {
        return outputStream;
    }

    public String getCachedBody() {
        return cachedBody.toString();
    }

    public byte[] getCachedBodyBytes() {
        return cachedBody.toByteArray();
    }
}
