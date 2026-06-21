{{- define "docshub.labels" -}}
app.kubernetes.io/name: docshub
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end -}}

{{- define "docshub.webImage" -}}
{{ .Values.image.registry }}/web:{{ .Values.image.tag }}
{{- end -}}

{{- define "docshub.adminImage" -}}
{{ .Values.image.registry }}/admin:{{ .Values.image.tag }}
{{- end -}}
