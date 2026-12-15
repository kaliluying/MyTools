package model

type Category struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Icon string `json:"icon"`
}

type Link struct {
	Label string `json:"label"`
	URL   string `json:"url"`
}

type SoftwareItem struct {
	ID              string   `json:"id"`
	Name            string   `json:"name"`
	Icon            string   `json:"icon"`
	Description     string   `json:"description"`
	FullDescription string   `json:"fullDescription"`
	Category        []string `json:"category"`
	Links           []Link   `json:"links"`
}
